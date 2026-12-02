import { toAppError } from '@/domain/errors';
import type { CachedResult, Vehicle, VehicleInput } from '@/domain/types';
import { normalizePlate } from '@/domain/validators';
import { isOnline } from '@/services/connectivity';
import { supabase } from '@/services/supabaseClient';
import {
  enqueue,
  listPending,
  removePending,
  replacePendingPayload,
  type PendingOperation,
} from '@/storage/offlineQueue';

import { cachedQuery } from './cachedQuery';

export type VehicleItem = Vehicle & { pendingSync?: boolean };

export interface WriteResult {
  queued: boolean;
}

export interface SyncReport {
  synced: number;
  failures: string[];
}

const isLocalId = (id: string) => id.startsWith('local-');

function normalize(input: VehicleInput): VehicleInput {
  return {
    brand: input.brand.trim(),
    model: input.model.trim(),
    color: input.color.trim(),
    plate: normalizePlate(input.plate),
    seats: Number(input.seats),
  };
}

/** Aplica sobre a lista do servidor as operações que ainda aguardam sincronização. */
function applyPending(userId: string, base: Vehicle[], pending: PendingOperation[]): VehicleItem[] {
  let items: VehicleItem[] = [...base];
  for (const op of pending) {
    if (op.type === 'vehicle.create') {
      items.push({
        ...op.payload,
        id: op.id,
        driver_id: userId,
        created_at: op.createdAt,
        pendingSync: true,
      });
    } else if (op.type === 'vehicle.update') {
      items = items.map((v) => (v.id === op.targetId ? { ...v, ...op.payload, pendingSync: true } : v));
    } else {
      items = items.filter((v) => v.id !== op.targetId);
    }
  }
  return items;
}

async function executeRemote(userId: string, op: PendingOperation): Promise<void> {
  if (op.type === 'vehicle.create') {
    const { error } = await supabase.from('vehicles').insert({ ...op.payload, driver_id: userId });
    if (error) throw toAppError(error);
  } else if (op.type === 'vehicle.update') {
    const { error } = await supabase.from('vehicles').update(op.payload).eq('id', op.targetId);
    if (error) throw toAppError(error);
  } else {
    const { error } = await supabase.from('vehicles').delete().eq('id', op.targetId);
    if (error) throw toAppError(error);
  }
}

export const vehicleRepository = {
  async listMine(userId: string): Promise<CachedResult<VehicleItem[]>> {
    const result = await cachedQuery(`vehicles/${userId}`, async () => {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .eq('driver_id', userId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as Vehicle[];
    });
    const pending = await listPending(userId);
    return { ...result, data: applyPending(userId, result.data, pending) };
  },

  async create(userId: string, input: VehicleInput): Promise<WriteResult> {
    const payload = normalize(input);
    if (!(await isOnline())) {
      await enqueue(userId, { type: 'vehicle.create', payload });
      return { queued: true };
    }
    const { error } = await supabase.from('vehicles').insert({ ...payload, driver_id: userId });
    if (error) throw toAppError(error);
    return { queued: false };
  },

  async update(userId: string, id: string, input: VehicleInput): Promise<WriteResult> {
    const payload = normalize(input);
    if (isLocalId(id)) {
      await replacePendingPayload(id, payload);
      return { queued: true };
    }
    if (!(await isOnline())) {
      await enqueue(userId, { type: 'vehicle.update', targetId: id, payload });
      return { queued: true };
    }
    const { error } = await supabase.from('vehicles').update(payload).eq('id', id);
    if (error) throw toAppError(error);
    return { queued: false };
  },

  async remove(userId: string, id: string): Promise<WriteResult> {
    if (isLocalId(id)) {
      await removePending(id);
      return { queued: false };
    }
    if (!(await isOnline())) {
      await enqueue(userId, { type: 'vehicle.delete', targetId: id });
      return { queued: true };
    }
    const { error } = await supabase.from('vehicles').delete().eq('id', id);
    if (error) throw toAppError(error);
    return { queued: false };
  },

  async pendingCount(userId: string): Promise<number> {
    return (await listPending(userId)).length;
  },

  /**
   * Envia a fila offline ao servidor, na ordem em que as ações foram feitas.
   * Operações rejeitadas pelas regras (ex.: placa duplicada) são descartadas e informadas.
   */
  async syncPending(userId: string): Promise<SyncReport> {
    const report: SyncReport = { synced: 0, failures: [] };
    const pending = await listPending(userId);
    for (const op of pending) {
      try {
        await executeRemote(userId, op);
        await removePending(op.id);
        report.synced += 1;
      } catch (error) {
        const appError = toAppError(error);
        if (appError.kind === 'network') break; // tenta de novo na próxima reconexão
        await removePending(op.id);
        report.failures.push(appError.message);
      }
    }
    return report;
  },
};
