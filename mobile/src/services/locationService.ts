import * as Location from 'expo-location';

import { AppError } from '@/domain/errors';

export interface CurrentPlace {
  latitude: number;
  longitude: number;
  address: string;
  postalCode: string | null;
}

/** Recurso nativo (R8): geolocalização para preencher o ponto de partida. */
export async function getCurrentPlace(): Promise<CurrentPlace> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new AppError(
      'Permissão de localização negada. Ative nas configurações do aparelho ou informe o endereço manualmente.',
      'validation',
    );
  }

  let position: Location.LocationObject;
  try {
    position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  } catch {
    throw new AppError('Não foi possível obter sua localização. Verifique se o GPS está ligado.', 'unknown');
  }

  const { latitude, longitude } = position.coords;
  let address = `Lat ${latitude.toFixed(5)}, Lng ${longitude.toFixed(5)}`;
  let postalCode: string | null = null;

  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (place) {
      const street = [place.street, place.streetNumber].filter(Boolean).join(', ');
      const formatted = [street, place.district, place.city ?? place.subregion].filter(Boolean).join(' - ');
      if (formatted) address = formatted;
      postalCode = place.postalCode ?? null;
    }
  } catch {
    // Sem geocodificação reversa (ex.: navegador): mantém as coordenadas como endereço.
  }

  return { latitude, longitude, address, postalCode };
}
