import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistência local (R5): guarda a última resposta de cada consulta para que o
 * aplicativo continue exibindo dados quando o aparelho estiver sem internet.
 */
const PREFIX = '@drivetopuc/cache/';

interface CacheEntry<T> {
  savedAt: string;
  data: T;
}

export async function writeCache<T>(key: string, data: T): Promise<void> {
  const entry: CacheEntry<T> = { savedAt: new Date().toISOString(), data };
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Falha ao gravar o cache não deve interromper o uso do app.
  }
}

export async function readCache<T>(key: string): Promise<CacheEntry<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as CacheEntry<T>) : null;
  } catch {
    return null;
  }
}

/** Remove todos os dados em cache (usado no logout, para não vazar dados entre contas). */
export async function clearCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(PREFIX)));
  } catch {
    // Ignora: o cache é descartável.
  }
}
