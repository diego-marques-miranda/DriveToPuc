/** Validações de entrada dos formulários. Retornam a mensagem de erro ou null. */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Placa no padrão antigo (ABC1234) ou Mercosul (ABC1D23).
const PLATE_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export function validateName(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Informe seu nome completo';
  if (name.length < 3 || !name.includes(' ')) return 'Informe nome e sobrenome';
  return null;
}

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Informe seu e-mail';
  if (!EMAIL_REGEX.test(email)) return 'Informe um e-mail válido';
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Informe sua senha';
  if (value.length < 6) return 'A senha deve possuir pelo menos 6 caracteres';
  return null;
}

export function validatePasswordConfirmation(password: string, confirmation: string): string | null {
  if (!confirmation) return 'Confirme sua senha';
  if (password !== confirmation) return 'As senhas não coincidem';
  return null;
}

export function validatePhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (!digits) return null; // opcional
  if (digits.length < 10 || digits.length > 11) return 'Informe DDD + número';
  return null;
}

export function normalizePlate(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function validatePlate(value: string): string | null {
  const plate = normalizePlate(value);
  if (!plate) return 'Informe a placa';
  if (!PLATE_REGEX.test(plate)) return 'Placa inválida (ex.: ABC1D23 ou ABC1234)';
  return null;
}

export function validateRequired(value: string, label: string, min = 2): string | null {
  const text = value.trim();
  if (!text) return `Informe ${label}`;
  if (text.length < min) return `${label[0].toUpperCase()}${label.slice(1)} muito curto`;
  return null;
}

export function validateVehicleSeats(value: string): string | null {
  const seats = Number(value);
  if (!value) return 'Informe a quantidade de lugares';
  if (!Number.isInteger(seats) || seats < 2 || seats > 8) return 'Entre 2 e 8 lugares (incluindo o motorista)';
  return null;
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function validateCep(value: string): string | null {
  const digits = onlyDigits(value);
  if (!digits) return null; // opcional
  if (digits.length !== 8) return 'O CEP deve ter 8 dígitos';
  return null;
}

/** Converte "12,50" ou "12.50" em número. */
export function parseMoney(value: string): number {
  return Number(value.replace(/\s/g, '').replace(',', '.'));
}
