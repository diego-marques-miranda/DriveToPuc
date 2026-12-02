import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toAppError } from '@/domain/errors';
import type { CachedResult } from '@/domain/types';
import { useConnectivity } from '@/context/ConnectivityContext';

export interface AsyncData<T> {
  data: T | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  fromCache: boolean;
  cachedAt: string | null;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Carrega dados sempre que a tela ganha foco e expõe os estados de
 * carregamento, erro e origem (servidor ou cache) para a interface (R10).
 * `key` identifica a consulta: quando muda, os dados são recarregados.
 */
export function useAsyncData<T>(loader: () => Promise<CachedResult<T>>, key: string): AsyncData<T> {
  const { syncVersion } = useConnectivity();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const hasData = useRef(false);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const run = useCallback(
    async (mode: 'load' | 'refresh') => {
      if (mode === 'refresh') setRefreshing(true);
      else if (!hasData.current) setLoading(true);
      try {
        const result = await loaderRef.current();
        setData(result.data);
        setFromCache(result.fromCache);
        setCachedAt(result.cachedAt);
        setError(null);
        hasData.current = true;
      } catch (err) {
        setError(toAppError(err).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // Recarrega quando a chave muda ou quando a fila offline foi sincronizada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, syncVersion],
  );

  useFocusEffect(
    useCallback(() => {
      run('load');
    }, [run]),
  );

  return {
    data,
    loading,
    refreshing,
    error,
    fromCache,
    cachedAt,
    reload: () => run('load'),
    refresh: () => run('refresh'),
  };
}
