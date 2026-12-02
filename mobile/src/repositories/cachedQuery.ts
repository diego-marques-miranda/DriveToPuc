import { AppError, toAppError } from '@/domain/errors';
import type { CachedResult } from '@/domain/types';
import { isOnline } from '@/services/connectivity';
import { readCache, writeCache } from '@/storage/localCache';

/**
 * Estratégia "rede primeiro, cache como reserva":
 * - online: busca no Supabase e atualiza o cache local;
 * - offline ou falha de rede: devolve o último dado salvo, sinalizando fromCache.
 */
export async function cachedQuery<T>(cacheKey: string, fetcher: () => Promise<T>): Promise<CachedResult<T>> {
  if (await isOnline()) {
    try {
      const data = await fetcher();
      await writeCache(cacheKey, data);
      return { data, fromCache: false, cachedAt: null };
    } catch (error) {
      const appError = toAppError(error);
      if (appError.kind !== 'network') throw appError;
    }
  }

  const cached = await readCache<T>(cacheKey);
  if (cached) {
    return { data: cached.data, fromCache: true, cachedAt: cached.savedAt };
  }
  throw new AppError('Você está sem conexão e ainda não há dados salvos neste aparelho.', 'network');
}

/** Garante conexão antes de operações que só o servidor pode validar. */
export async function requireOnline(action: string): Promise<void> {
  if (!(await isOnline())) {
    throw new AppError(`Sem conexão: conecte-se à internet para ${action}.`, 'network');
  }
}
