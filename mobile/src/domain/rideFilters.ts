import { campusLabel } from './campus';
import { availableSeats } from './rules';
import type { Ride, RideFilters } from './types';

export const DEFAULT_FILTERS: RideFilters = {
  destination: null,
  date: null,
  maxPrice: null,
  search: '',
  sort: 'departure',
};

function sameLocalDay(iso: string, ymd: string): boolean {
  const d = new Date(iso);
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return local === ymd;
}

/**
 * Filtro, busca e ordenação (R9) aplicados no aparelho, o que permite
 * filtrar inclusive os dados em cache quando não há internet.
 */
export function applyRideFilters(rides: Ride[], filters: RideFilters, now: Date = new Date()): Ride[] {
  const term = filters.search.trim().toLowerCase();

  const filtered = rides.filter((ride) => {
    if (ride.status !== 'ATIVA') return false;
    if (new Date(ride.departure_at) <= now) return false;
    if (availableSeats(ride) === 0) return false;
    if (filters.destination && ride.destination !== filters.destination) return false;
    if (filters.date && !sameLocalDay(ride.departure_at, filters.date)) return false;
    if (filters.maxPrice !== null && Number(ride.price) > filters.maxPrice) return false;
    if (term) {
      const haystack = [ride.origin_address, ride.driver?.full_name ?? '', campusLabel(ride.destination), ride.notes ?? '']
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case 'price':
      sorted.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case 'seats':
      sorted.sort((a, b) => availableSeats(b) - availableSeats(a));
      break;
    default:
      sorted.sort((a, b) => new Date(a.departure_at).getTime() - new Date(b.departure_at).getTime());
  }
  return sorted;
}

export function countActiveFilters(filters: RideFilters): number {
  return [filters.destination, filters.date, filters.maxPrice].filter((v) => v !== null).length;
}
