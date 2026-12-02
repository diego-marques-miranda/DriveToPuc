import { CAMPUS_OPTIONS } from './campus';
import { estimatedSavings } from './rules';
import type { Booking, Campus, Ride } from './types';

export interface CampusCount {
  campus: Campus;
  label: string;
  count: number;
}

function countByCampus(destinations: Campus[]): CampusCount[] {
  return CAMPUS_OPTIONS.map((option) => ({
    campus: option.value,
    label: option.label,
    count: destinations.filter((d) => d === option.value).length,
  }));
}

const isUpcoming = (iso: string, now: Date) => new Date(iso) > now;

export interface DriverStats {
  activeRides: number;
  reservedSeats: number;
  passengersTransported: number;
  estimatedRevenue: number;
  nextRide: Ride | null;
  byCampus: CampusCount[];
}

/** Visão consolidada do motorista (R9). */
export function driverStats(rides: Ride[], now: Date = new Date()): DriverStats {
  const active = rides.filter((r) => r.status === 'ATIVA' && isUpcoming(r.departure_at, now));
  const done = rides.filter((r) => r.status === 'CONCLUIDA' || (r.status === 'ATIVA' && !isUpcoming(r.departure_at, now)));
  const nextRide = [...active].sort((a, b) => +new Date(a.departure_at) - +new Date(b.departure_at))[0] ?? null;
  return {
    activeRides: active.length,
    reservedSeats: active.reduce((sum, r) => sum + r.seats_taken, 0),
    passengersTransported: done.reduce((sum, r) => sum + r.seats_taken, 0),
    estimatedRevenue: done.reduce((sum, r) => sum + r.seats_taken * Number(r.price), 0),
    nextRide,
    byCampus: countByCampus(rides.filter((r) => r.status !== 'CANCELADA').map((r) => r.destination)),
  };
}

export interface PassengerStats {
  activeBookings: number;
  completedTrips: number;
  totalSpent: number;
  estimatedSavings: number;
  nextBooking: Booking | null;
  byCampus: CampusCount[];
}

/** Visão consolidada do passageiro (R9). */
export function passengerStats(bookings: Booking[], now: Date = new Date()): PassengerStats {
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMADA' && b.ride && b.ride.status !== 'CANCELADA');
  const upcoming = confirmed.filter((b) => isUpcoming(b.ride!.departure_at, now));
  const completed = confirmed.filter((b) => !isUpcoming(b.ride!.departure_at, now) || b.ride!.status === 'CONCLUIDA');
  const nextBooking =
    [...upcoming].sort((a, b) => +new Date(a.ride!.departure_at) - +new Date(b.ride!.departure_at))[0] ?? null;
  return {
    activeBookings: upcoming.length,
    completedTrips: completed.length,
    totalSpent: completed.reduce((sum, b) => sum + b.seats * Number(b.ride!.price), 0),
    estimatedSavings: completed.reduce((sum, b) => sum + estimatedSavings(Number(b.ride!.price), b.seats), 0),
    nextBooking,
    byCampus: countByCampus(confirmed.map((b) => b.ride!.destination)),
  };
}
