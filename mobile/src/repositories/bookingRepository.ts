import { toAppError } from '@/domain/errors';
import type { Booking, CachedResult, Ride } from '@/domain/types';
import { supabase } from '@/services/supabaseClient';

import { cachedQuery, requireOnline } from './cachedQuery';

const PASSENGER_SELECT =
  '*, ride:rides(*, driver:profiles!rides_driver_id_fkey(id, full_name, phone), vehicle:vehicles(id, brand, model, color, plate, seats))';
const DRIVER_SELECT = '*, passenger:profiles!bookings_passenger_id_fkey(id, full_name, phone)';

function normalize(row: Booking): Booking {
  return row.ride ? { ...row, ride: { ...row.ride, price: Number(row.ride.price) } as Ride } : row;
}

export const bookingRepository = {
  async listMine(passengerId: string): Promise<CachedResult<Booking[]>> {
    return cachedQuery(`bookings/passenger/${passengerId}`, async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select(PASSENGER_SELECT)
        .eq('passenger_id', passengerId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as Booking[]).map(normalize);
    });
  },

  /** Passageiros de uma carona (visível apenas para o motorista, via RLS). */
  async listForRide(rideId: string): Promise<CachedResult<Booking[]>> {
    return cachedQuery(`bookings/ride/${rideId}`, async () => {
      const { data, error } = await supabase
        .from('bookings')
        .select(DRIVER_SELECT)
        .eq('ride_id', rideId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as Booking[];
    });
  },

  async create(rideId: string, passengerId: string, seats: number): Promise<Booking> {
    await requireOnline('reservar a carona');
    const { data, error } = await supabase
      .from('bookings')
      .insert({ ride_id: rideId, passenger_id: passengerId, seats })
      .select(PASSENGER_SELECT)
      .single();
    if (error) throw toAppError(error);
    return normalize(data as Booking);
  },

  /** RN05: cancelamento até 1 hora antes da saída (validado também no banco). */
  async cancel(id: string): Promise<void> {
    await requireOnline('cancelar a reserva');
    const { error } = await supabase.from('bookings').update({ status: 'CANCELADA' }).eq('id', id);
    if (error) throw toAppError(error);
  },

  /** Remove do histórico uma reserva já cancelada. */
  async removeFromHistory(id: string): Promise<void> {
    await requireOnline('remover a reserva do histórico');
    const { error } = await supabase.from('bookings').delete().eq('id', id).eq('status', 'CANCELADA');
    if (error) throw toAppError(error);
  },
};
