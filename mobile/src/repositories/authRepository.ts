import { toAppError } from '@/domain/errors';
import type { Profile, UserRole } from '@/domain/types';
import { supabase } from '@/services/supabaseClient';
import { clearCache, readCache, writeCache } from '@/storage/localCache';

import { requireOnline } from './cachedQuery';

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string | null;
}

export const authRepository = {
  async signIn(email: string, password: string): Promise<void> {
    await requireOnline('entrar');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw toAppError(error);
  },

  /** Retorna true se a conta já está ativa (sessão criada) ou false se precisa confirmar o e-mail. */
  async signUp(input: SignUpInput): Promise<boolean> {
    await requireOnline('criar sua conta');
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        data: { full_name: input.fullName.trim(), role: input.role, phone: input.phone },
      },
    });
    if (error) throw toAppError(error);
    return Boolean(data.session);
  },

  async signOut(): Promise<void> {
    await clearCache();
    await supabase.auth.signOut();
  },

  /** Busca o perfil (papel MOTORISTA/PASSAGEIRO). Usa o cache se estiver offline. */
  async getProfile(userId: string): Promise<Profile> {
    const cacheKey = `profile/${userId}`;
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (error || !data) {
      const cached = await readCache<Profile>(cacheKey);
      if (cached) return cached.data;
      throw toAppError(error);
    }
    await writeCache(cacheKey, data);
    return data as Profile;
  },

  async updateProfile(userId: string, changes: { full_name: string; phone: string | null }): Promise<Profile> {
    await requireOnline('atualizar seu perfil');
    const { data, error } = await supabase.from('profiles').update(changes).eq('id', userId).select('*').single();
    if (error) throw toAppError(error);
    await writeCache(`profile/${userId}`, data);
    return data as Profile;
  },
};
