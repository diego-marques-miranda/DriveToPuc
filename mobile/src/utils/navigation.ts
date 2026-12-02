import { router, type Href } from 'expo-router';

/**
 * Volta para a tela anterior; se a tela foi aberta direto pelo link
 * (sem histórico), vai para a tela de reserva informada.
 */
export function goBackOr(fallback: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
