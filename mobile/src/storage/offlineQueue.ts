import AsyncStorage from '@react-native-async-storage/async-storage';

import type { VehicleInput } from '@/domain/types';

/**
 * Fila de sincronização (R5/R6): operações de veículo feitas sem internet ficam
 * guardadas no aparelho e são enviadas ao Supabase quando a conexão volta.
 *
 * Caronas e reservas NÃO entram na fila de propósito: elas dependem de vagas e
 * horários que só o servidor sabe validar no momento (RN01-RN03), então exigem conexão.
 */
const KEY = '@drivetopuc/offline-queue';

export type PendingOperation =
  | { id: string; userId: string; createdAt: string; type: 'vehicle.create'; payload: VehicleInput }
  | { id: string; userId: string; createdAt: string; type: 'vehicle.update'; targetId: string; payload: VehicleInput }
  | { id: string; userId: string; createdAt: string; type: 'vehicle.delete'; targetId: string };

type NewOperation =
  | { type: 'vehicle.create'; payload: VehicleInput }
  | { type: 'vehicle.update'; targetId: string; payload: VehicleInput }
  | { type: 'vehicle.delete'; targetId: string };

async function readAll(): Promise<PendingOperation[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingOperation[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(ops: PendingOperation[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(ops));
}

export async function enqueue(userId: string, op: NewOperation): Promise<PendingOperation> {
  const ops = await readAll();
  const entry = {
    ...op,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    createdAt: new Date().toISOString(),
  } as PendingOperation;
  await writeAll([...ops, entry]);
  return entry;
}

export async function listPending(userId: string): Promise<PendingOperation[]> {
  return (await readAll()).filter((op) => op.userId === userId);
}

export async function removePending(id: string): Promise<void> {
  const ops = await readAll();
  await writeAll(ops.filter((op) => op.id !== id));
}

/** Atualiza os dados de uma criação ainda não enviada (edição feita offline). */
export async function replacePendingPayload(id: string, payload: VehicleInput): Promise<void> {
  const ops = await readAll();
  await writeAll(ops.map((op) => (op.id === id && op.type !== 'vehicle.delete' ? { ...op, payload } : op)));
}
