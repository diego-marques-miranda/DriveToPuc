import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { campusLabel } from '@/domain/campus';
import type { Ride } from '@/domain/types';

const REMINDER_MINUTES_BEFORE = 30;
const CHANNEL_ID = 'lembretes-carona';
const isSupported = Platform.OS !== 'web';

if (isSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Lembretes de carona',
      importance: AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

/**
 * Recurso nativo (R8): agenda uma notificação local 30 minutos antes da saída.
 * Retorna false quando não foi possível agendar (web, permissão negada ou horário próximo demais).
 */
export async function scheduleRideReminder(ride: Pick<Ride, 'id' | 'departure_at' | 'destination'>): Promise<boolean> {
  if (!isSupported) return false;
  const triggerDate = new Date(new Date(ride.departure_at).getTime() - REMINDER_MINUTES_BEFORE * 60 * 1000);
  if (triggerDate.getTime() <= Date.now()) return false;

  try {
    if (!(await ensurePermission())) return false;
    await Notifications.scheduleNotificationAsync({
      identifier: `ride-${ride.id}`,
      content: {
        title: 'Sua carona sai em 30 minutos',
        body: `Destino: PUC Goiás - ${campusLabel(ride.destination)}. Não se atrase!`,
        data: { rideId: ride.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelRideReminder(rideId: string): Promise<void> {
  if (!isSupported) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(`ride-${rideId}`);
  } catch {
    // Lembrete inexistente: nada a fazer.
  }
}
