/** Erro com mensagem pronta para exibir ao usuário. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly kind: 'network' | 'validation' | 'auth' | 'unknown' = 'unknown',
  ) {
    super(message);
    this.name = 'AppError';
  }
}

interface ErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

const NETWORK_HINTS = ['Failed to fetch', 'Network request failed', 'NetworkError', 'fetch failed', 'timeout'];

/** Converte erros do Supabase/rede em mensagens claras em português. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const err = (error ?? {}) as ErrorLike;
  const message = err.message ?? '';

  if (NETWORK_HINTS.some((hint) => message.includes(hint))) {
    return new AppError('Sem conexão com o servidor. Verifique sua internet e tente novamente.', 'network');
  }
  // Exceções levantadas pelas regras de negócio no banco (RAISE EXCEPTION).
  if (err.code === 'P0001') {
    return new AppError(message, 'validation');
  }
  if (err.code === '23505') {
    if (message.includes('plate')) return new AppError('Já existe um veículo cadastrado com esta placa.', 'validation');
    if (message.includes('bookings_one_active_per_ride')) {
      return new AppError('Você já possui uma reserva nesta carona.', 'validation');
    }
    return new AppError('Registro duplicado.', 'validation');
  }
  if (err.code === '23503') {
    return new AppError('Este registro está em uso e não pode ser removido.', 'validation');
  }
  if (err.code === '42501') {
    return new AppError('Seu perfil não tem permissão para esta ação.', 'auth');
  }
  if (message.includes('Invalid login credentials')) {
    return new AppError('E-mail ou senha incorretos.', 'auth');
  }
  if (message.includes('Email not confirmed')) {
    return new AppError('Confirme seu e-mail pelo link enviado antes de entrar.', 'auth');
  }
  if (message.includes('User already registered')) {
    return new AppError('Este e-mail já está cadastrado.', 'auth');
  }
  if (/email address .* is invalid/i.test(message)) {
    return new AppError('Este e-mail não é aceito. Use um endereço de e-mail real.', 'validation');
  }
  if (message.includes('Password should be')) {
    return new AppError('Senha fraca: use pelo menos 6 caracteres.', 'validation');
  }
  if (message.toLowerCase().includes('rate limit')) {
    return new AppError('Muitas tentativas em pouco tempo. Aguarde alguns minutos.', 'auth');
  }
  return new AppError(message || 'Ocorreu um erro inesperado. Tente novamente.', 'unknown');
}
