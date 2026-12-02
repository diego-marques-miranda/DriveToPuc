import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { vehicleRepository } from '@/repositories/vehicleRepository';
import { subscribeToConnectivity } from '@/services/connectivity';

import { useAuth } from './AuthContext';

interface ConnectivityState {
  online: boolean;
  /** Mensagem do último resultado de sincronização, exibida no banner. */
  syncMessage: string | null;
  dismissSyncMessage: () => void;
  /** Incrementa quando a fila offline é sincronizada, para as telas recarregarem. */
  syncVersion: number;
}

const ConnectivityContext = createContext<ConnectivityState | null>(null);

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [online, setOnline] = useState(true);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const syncing = useRef(false);

  const syncQueue = useCallback(async () => {
    if (!profile || profile.role !== 'MOTORISTA' || syncing.current) return;
    syncing.current = true;
    try {
      const report = await vehicleRepository.syncPending(profile.id);
      if (report.synced > 0 || report.failures.length > 0) {
        const parts: string[] = [];
        if (report.synced > 0) parts.push(`${report.synced} alteração(ões) feitas offline foram sincronizadas.`);
        if (report.failures.length > 0) parts.push(`Não sincronizado: ${report.failures.join(' ')}`);
        setSyncMessage(parts.join(' '));
        setSyncVersion((v) => v + 1);
      }
    } finally {
      syncing.current = false;
    }
  }, [profile]);

  useEffect(() => {
    return subscribeToConnectivity((isOnline) => {
      setOnline(isOnline);
      if (isOnline) syncQueue();
    });
  }, [syncQueue]);

  const value = useMemo(
    () => ({ online, syncMessage, dismissSyncMessage: () => setSyncMessage(null), syncVersion }),
    [online, syncMessage, syncVersion],
  );

  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>;
}

export function useConnectivity(): ConnectivityState {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) throw new Error('useConnectivity deve ser usado dentro de ConnectivityProvider');
  return ctx;
}
