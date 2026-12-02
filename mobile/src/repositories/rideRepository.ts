import { toAppError } from '@/domain/errors';
import type { CachedResult, Ride, RideInput } from '@/domain/types';
import { supabase } from '@/services/supabaseClient';

import { cachedQuery, requireOnline } from './cachedQuery';

const RIDE_SELECT =
  '*, driver:profiles!rides_driver_id_fkey(id, full_name, phone), vehicle:vehicles(id, brand, model, color, plate, seats)';

function normalizeRide(row: Ride): Ride {
  return { ...row, price: Number(row.price) };
}

export const rideRepository = {
  /** Caronas ativas e futuras, para a tela de busca (filtros aplicados no aparelho). */
  async listAvailable(): Promise<CachedResult<Ride[]>> {
    return cachedQuery('rides/available', async () => {
      const { data, error } = await supabase
        .from('rides')
        .select(RIDE_SELECT)
        .eq('status', 'ATIVA')
        .gt('departure_at', new Date().toISOString())
        .order('departure_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data as Ride[]).map(normalizeRide);
    });
  },

  async listByDriver(driverId: string): Promise<CachedResult<Ride[]>> {
    return cachedQuery(`rides/driver/${driverId}`, async () => {
      const { data, error } = await supabase
        .from('rides')
        .select(RIDE_SELECT)
        .eq('driver_id', driverId)
        .order('departure_at', { ascending: false });
      if (error) throw error;
      return (data as Ride[]).map(normalizeRide);
    });
  },

  async getById(id: string): Promise<CachedResult<Ride>> {
    return cachedQuery(`rides/${id}`, async () => {
      const { data, error } = await supabase.from('rides').select(RIDE_SELECT).eq('id', id).single();
      if (error) throw error;
      return normalizeRide(data as Ride);
    });
  },

  async create(driverId: string, input: RideInput): Promise<Ride> {
    await requireOnline('publicar a carona');
    const { data, error } = await supabase
      .from('rides')
      .insert({ ...input, driver_id: driverId })
      .select(RIDE_SELECT)
      .single();
    if (error) throw toAppError(error);
    return normalizeRide(data as Ride);
  },

  async update(id: string, input: RideInput): Promise<Ride> {
    await requireOnline('alterar a carona');
    const { data, error } = await supabase.from('rides').update(input).eq('id', id).select(RIDE_SELECT).single();
    if (error) throw toAppError(error);
    return normalizeRide(data as Ride);
  },

  /** RN04: cancela a carona e, no banco, todas as reservas dela. */
  async cancel(id: string): Promise<void> {
    await requireOnline('cancelar a carona');
    const { error } = await supabase.from('rides').update({ status: 'CANCELADA' }).eq('id', id);
    if (error) throw toAppError(error);
  },

  async complete(id: string): Promise<void> {
    await requireOnline('concluir a carona');
    const { error } = await supabase.from('rides').update({ status: 'CONCLUIDA' }).eq('id', id);
    if (error) throw toAppError(error);
  },

  async remove(id: string): Promise<void> {
    await requireOnline('excluir a carona');
    const { error } = await supabase.from('rides').delete().eq('id', id);
    if (error) throw toAppError(error);
  },
};
