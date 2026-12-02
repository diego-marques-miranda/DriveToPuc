/**
 * Regras de negócio do Drive-To-PUC.
 *
 * As mesmas regras são aplicadas no banco (triggers em supabase/migrations).
 * Aqui elas são verificadas antes do envio, para dar retorno imediato ao usuário
 * e para funcionar mesmo quando o aparelho está sem conexão.
 *
 * RN01 - Reserva não pode exceder as vagas disponíveis.
 * RN02 - Passageiro não reserva carona própria, indisponível, nem duas caronas
 *        com menos de 60 minutos de diferença.
 * RN03 - Carona: saída com >= 30 min de antecedência, vagas <= lugares do veículo - 1,
 *        e o motorista não pode ter duas caronas ativas com < 60 min de diferença.
 * RN04 - Carona com reservas confirmadas não pode ser excluída (apenas cancelada)
 *        nem ter as vagas reduzidas abaixo do já reservado.
 * RN05 - Reserva só pode ser cancelada até 1 hora antes da saída.
 * RN06 - O valor por passageiro é limitado a R$ 50,00 (rateio de custos, sem lucro).
 */
import type { Booking, Ride, Vehicle } from './types';

export const MIN_ADVANCE_MINUTES = 30;
export const RIDE_CONFLICT_MINUTES = 60;
export const CANCEL_LIMIT_MINUTES = 60;
export const MAX_PRICE = 50;

const MINUTE = 60 * 1000;

export type RuleResult = { ok: true } | { ok: false; message: string };

const ok: RuleResult = { ok: true };
const fail = (message: string): RuleResult => ({ ok: false, message });

export function availableSeats(ride: Pick<Ride, 'seats_offered' | 'seats_taken'>): number {
  return Math.max(ride.seats_offered - ride.seats_taken, 0);
}

function minutesBetween(a: string | Date, b: string | Date): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / MINUTE;
}

/** RN01 + RN02 */
export function canBook(params: {
  ride: Ride;
  passengerId: string;
  seats: number;
  myActiveBookings: Booking[];
  now?: Date;
}): RuleResult {
  const { ride, passengerId, seats, myActiveBookings } = params;
  const now = params.now ?? new Date();

  if (ride.status !== 'ATIVA' || new Date(ride.departure_at) <= now) {
    return fail('RN02: esta carona não está mais disponível.');
  }
  if (ride.driver_id === passengerId) {
    return fail('RN02: você não pode reservar a sua própria carona.');
  }
  if (myActiveBookings.some((b) => b.ride_id === ride.id && b.status === 'CONFIRMADA')) {
    return fail('Você já possui uma reserva nesta carona.');
  }
  const conflict = myActiveBookings.find(
    (b) =>
      b.status === 'CONFIRMADA' &&
      b.ride?.status === 'ATIVA' &&
      minutesBetween(b.ride.departure_at, ride.departure_at) < RIDE_CONFLICT_MINUTES,
  );
  if (conflict) {
    return fail('RN02: você já tem uma reserva com menos de 1 hora de diferença.');
  }
  if (seats < 1) {
    return fail('Selecione ao menos 1 vaga.');
  }
  const free = availableSeats(ride);
  if (seats > free) {
    return fail(`RN01: restam apenas ${free} vaga(s) nesta carona.`);
  }
  return ok;
}

/** RN03 + RN04 + RN06 */
export function canSaveRide(params: {
  departureAt: Date;
  seatsOffered: number;
  price: number;
  vehicle: Pick<Vehicle, 'seats'> | null;
  myActiveRides: Pick<Ride, 'id' | 'departure_at' | 'status'>[];
  editingRide?: Pick<Ride, 'id' | 'seats_taken'> | null;
  now?: Date;
}): RuleResult {
  const { departureAt, seatsOffered, price, vehicle, myActiveRides, editingRide } = params;
  const now = params.now ?? new Date();

  if (!vehicle) {
    return fail('RN03: cadastre e selecione um veículo antes de oferecer a carona.');
  }
  if (departureAt.getTime() < now.getTime() + MIN_ADVANCE_MINUTES * MINUTE) {
    return fail('RN03: a carona deve sair com pelo menos 30 minutos de antecedência.');
  }
  const maxSeats = vehicle.seats - 1;
  if (seatsOffered < 1 || seatsOffered > maxSeats) {
    return fail(`RN03: este veículo comporta de 1 a ${maxSeats} passageiro(s).`);
  }
  if (editingRide && seatsOffered < editingRide.seats_taken) {
    return fail(
      `RN04: já existem ${editingRide.seats_taken} vaga(s) reservada(s); não é possível reduzir abaixo disso.`,
    );
  }
  if (Number.isNaN(price) || price < 0 || price > MAX_PRICE) {
    return fail('RN06: o valor por passageiro deve estar entre R$ 0,00 e R$ 50,00.');
  }
  const conflict = myActiveRides.find(
    (r) =>
      r.status === 'ATIVA' &&
      r.id !== editingRide?.id &&
      minutesBetween(r.departure_at, departureAt) < RIDE_CONFLICT_MINUTES,
  );
  if (conflict) {
    return fail('RN03: você já tem uma carona ativa com menos de 1 hora de diferença.');
  }
  return ok;
}

/** RN04 */
export function canDeleteRide(ride: Pick<Ride, 'seats_taken'>): RuleResult {
  if (ride.seats_taken > 0) {
    return fail('RN04: a carona possui reservas confirmadas. Cancele a carona em vez de excluí-la.');
  }
  return ok;
}

/** RN05 */
export function canCancelBooking(
  booking: Pick<Booking, 'status'>,
  ride: Pick<Ride, 'departure_at' | 'status'>,
  now: Date = new Date(),
): RuleResult {
  if (booking.status !== 'CONFIRMADA') {
    return fail('Esta reserva já foi cancelada.');
  }
  const minutesLeft = (new Date(ride.departure_at).getTime() - now.getTime()) / MINUTE;
  if (ride.status === 'ATIVA' && minutesLeft < CANCEL_LIMIT_MINUTES) {
    return fail('RN05: o cancelamento só é permitido até 1 hora antes da saída.');
  }
  return ok;
}

/** Economia estimada do passageiro em relação a um aplicativo de transporte. */
export function estimatedSavings(pricePaid: number, seats: number): number {
  const REFERENCE_APP_FARE = 25;
  return Math.max(REFERENCE_APP_FARE - pricePaid, 0) * seats;
}
