// As variáveis EXPO_PUBLIC_* vêm do arquivo .env (não versionado).
// Veja .env.example para o formato esperado.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Configuração ausente: defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env',
  );
}

export const env = {
  supabaseUrl,
  supabaseAnonKey,
  viaCepBaseUrl: 'https://viacep.com.br/ws',
};
