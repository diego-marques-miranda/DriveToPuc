import { env } from '@/config/env';
import { AppError } from '@/domain/errors';
import { onlyDigits } from '@/domain/validators';

export interface CepAddress {
  cep: string;
  street: string;
  district: string;
  city: string;
  state: string;
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

const TIMEOUT_MS = 8000;

/** Integração externa (R7): consulta de endereço pelo CEP na API pública ViaCEP. */
export async function fetchAddressByCep(cep: string): Promise<CepAddress> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) {
    throw new AppError('O CEP deve ter 8 dígitos.', 'validation');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${env.viaCepBaseUrl}/${digits}/json/`, { signal: controller.signal });
    if (!response.ok) {
      throw new AppError('Serviço de CEP indisponível no momento. Digite o endereço manualmente.', 'network');
    }
    const data = (await response.json()) as ViaCepResponse;
    if (data.erro) {
      throw new AppError('CEP não encontrado.', 'validation');
    }
    return {
      cep: data.cep ?? digits,
      street: data.logradouro ?? '',
      district: data.bairro ?? '',
      city: data.localidade ?? '',
      state: data.uf ?? '',
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      'Não foi possível consultar o CEP (sem conexão ou serviço fora do ar). Digite o endereço manualmente.',
      'network',
    );
  } finally {
    clearTimeout(timer);
  }
}

export function formatCepAddress(address: CepAddress): string {
  return [address.street, address.district, `${address.city}/${address.state}`].filter(Boolean).join(', ');
}
