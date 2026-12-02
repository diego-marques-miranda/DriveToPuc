export type UserRole = 'MOTORISTA' | 'PASSAGEIRO';
export type RideStatus = 'ATIVA' | 'CANCELADA' | 'CONCLUIDA';
export type BookingStatus = 'CONFIRMADA' | 'CANCELADA';
export type Campus = 'AREA_I' | 'AREA_II' | 'AREA_III' | 'AREA_IV' | 'AREA_V';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  created_at: string;
}

export interface Vehicle {
  id: string;
  driver_id: string;
  brand: string;
  model: string;
  color: string;
  plate: string;
  seats: number;
  created_at: string;
}

export type VehicleInput = Pick<Vehicle, 'brand' | 'model' | 'color' | 'plate' | 'seats'>;

export interface Ride {
  id: string;
  driver_id: string;
  vehicle_id: string;
  origin_cep: string | null;
  origin_address: string;
  origin_lat: number | null;
  origin_lng: number | null;
  destination: Campus;
  departure_at: string;
  seats_offered: number;
  seats_taken: number;
  price: number;
  notes: string | null;
  status: RideStatus;
  created_at: string;
  updated_at: string;
  driver?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null;
  vehicle?: Pick<Vehicle, 'id' | 'brand' | 'model' | 'color' | 'plate' | 'seats'> | null;
}

export type RideInput = Pick<
  Ride,
  | 'vehicle_id'
  | 'origin_cep'
  | 'origin_address'
  | 'origin_lat'
  | 'origin_lng'
  | 'destination'
  | 'departure_at'
  | 'seats_offered'
  | 'price'
  | 'notes'
>;

export interface Booking {
  id: string;
  ride_id: string;
  passenger_id: string;
  seats: number;
  status: BookingStatus;
  created_at: string;
  cancelled_at: string | null;
  ride?: Ride | null;
  passenger?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null;
}

export type SortOption = 'departure' | 'price' | 'seats';

export interface RideFilters {
  destination: Campus | null;
  date: string | null; // AAAA-MM-DD
  maxPrice: number | null;
  search: string;
  sort: SortOption;
}

/** Resultado de leitura que pode ter vindo do cache local (modo offline). */
export interface CachedResult<T> {
  data: T;
  fromCache: boolean;
  cachedAt: string | null;
}
