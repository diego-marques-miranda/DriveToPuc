import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Profile } from '@/domain/types';
import { authRepository, type SignUpInput } from '@/repositories/authRepository';
import { supabase } from '@/services/supabaseClient';

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  /** true enquanto a sessão salva no aparelho está sendo restaurada. */
  initializing: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<boolean>;
  signOut: () => Promise<void>;
  reloadProfile: () => Promise<void>;
  setProfile: (profile: Profile) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      setProfileError(null);
      setProfile(await authRepository.getProfile(userId));
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Não foi possível carregar seu perfil.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session) await loadProfile(data.session.user.id);
      setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (!newSession) {
        setProfile(null);
      } else {
        // Fora do callback para não bloquear o cliente do Supabase.
        setTimeout(() => loadProfile(newSession.user.id), 0);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      profile,
      initializing,
      profileError,
      signIn: authRepository.signIn,
      signUp: authRepository.signUp,
      signOut: authRepository.signOut,
      reloadProfile: async () => {
        if (session) await loadProfile(session.user.id);
      },
      setProfile,
    }),
    [session, profile, initializing, profileError, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}

/** Atalho para telas que só existem com usuário logado e perfil carregado. */
export function useCurrentUser(): Profile {
  const { profile } = useAuth();
  if (!profile) throw new Error('Perfil não carregado');
  return profile;
}
