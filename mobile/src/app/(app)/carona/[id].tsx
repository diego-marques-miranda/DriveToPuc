import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CacheNotice } from '@/components/OfflineBanner';
import { Screen } from '@/components/Screen';
import { ErrorState, InlineError, LoadingState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { useCurrentUser } from '@/context/AuthContext';
import { campusLabel } from '@/domain/campus';
import { toAppError } from '@/domain/errors';
import { availableSeats, canBook, canCancelBooking, canDeleteRide } from '@/domain/rules';
import type { Booking, Profile, Ride } from '@/domain/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { bookingRepository } from '@/repositories/bookingRepository';
import { rideRepository } from '@/repositories/rideRepository';
import { cancelRideReminder, scheduleRideReminder } from '@/services/notificationService';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { confirmAction, showMessage } from '@/utils/dialog';
import { formatDateTime, formatMoney, maskPhone } from '@/utils/format';
import { goBackOr } from '@/utils/navigation';

function InfoLine({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useColors();
  return (
    <View style={styles.line}>
      <Ionicons name={icon} size={18} color={c.textMuted} />
      <Text style={[styles.lineText, { color: c.text }]}>{text}</Text>
    </View>
  );
}

function openInMaps(ride: Ride) {
  const query =
    ride.origin_lat !== null && ride.origin_lng !== null
      ? `${ride.origin_lat},${ride.origin_lng}`
      : encodeURIComponent(`${ride.origin_address}, Goiânia - GO`);
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() =>
    showMessage('Mapa indisponível', 'Não foi possível abrir o aplicativo de mapas.'),
  );
}

/** Ações do passageiro: reservar (RN01/RN02) ou cancelar (RN05). */
function PassengerActions({ ride, user, onChanged }: { ride: Ride; user: Profile; onChanged: () => void }) {
  const c = useColors();
  const bookings = useAsyncData(() => bookingRepository.listMine(user.id), `bookings/passenger/${user.id}`);
  const [seats, setSeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (bookings.loading) return <LoadingState message="Verificando suas reservas..." />;
  const mine = (bookings.data ?? []).filter((b) => b.ride_id === ride.id);
  const active = mine.find((b) => b.status === 'CONFIRMADA');
  const lastCancelled = mine.find((b) => b.status === 'CANCELADA');
  const free = availableSeats(ride);

  async function handleBook() {
    const rule = canBook({ ride, passengerId: user.id, seats, myActiveBookings: bookings.data ?? [] });
    if (!rule.ok) {
      setError(rule.message);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await bookingRepository.create(ride.id, user.id, seats);
      const reminder = await scheduleRideReminder(ride);
      showMessage(
        'Reserva confirmada!',
        reminder ? 'Você receberá um lembrete 30 minutos antes da saída.' : 'Confira os detalhes em Minhas reservas.',
      );
      onChanged();
      bookings.reload();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(booking: Booking) {
    const rule = canCancelBooking(booking, ride);
    if (!rule.ok) {
      setError(rule.message);
      return;
    }
    if (!(await confirmAction('Cancelar reserva', 'Sua vaga será liberada para outros passageiros.', 'Cancelar reserva'))) return;
    setBusy(true);
    setError(null);
    try {
      await bookingRepository.cancel(booking.id);
      await cancelRideReminder(ride.id);
      onChanged();
      bookings.reload();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(booking: Booking) {
    if (!(await confirmAction('Remover do histórico', 'A reserva cancelada será apagada definitivamente.', 'Remover'))) return;
    setBusy(true);
    try {
      await bookingRepository.removeFromHistory(booking.id);
      bookings.reload();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setBusy(false);
    }
  }

  if (active) {
    return (
      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: c.text }]}>Sua reserva</Text>
          <StatusBadge status="CONFIRMADA" />
        </View>
        <Text style={[styles.lineText, { color: c.text }]}>
          {active.seats} vaga(s) · total {formatMoney(active.seats * ride.price)}
        </Text>
        <Text style={[styles.small, { color: c.textMuted }]}>Cancelamento permitido até 1 hora antes da saída (RN05).</Text>
        <InlineError message={error} />
        <Button label="Cancelar reserva" variant="danger" icon="close-circle-outline" onPress={() => handleCancel(active)} loading={busy} />
      </Card>
    );
  }

  const bookable = ride.status === 'ATIVA' && new Date(ride.departure_at) > new Date() && free > 0;

  return (
    <Card>
      <Text style={[styles.cardTitle, { color: c.text }]}>Reservar vaga</Text>
      {bookable ? (
        <>
          <View style={styles.stepper}>
            <Button label="−" variant="secondary" onPress={() => setSeats(Math.max(1, seats - 1))} disabled={seats <= 1} style={styles.stepButton} />
            <Text style={[styles.stepValue, { color: c.text }]} accessibilityLabel={`${seats} vaga(s)`} accessibilityLiveRegion="polite">
              {seats}
            </Text>
            <Button
              label="+"
              variant="secondary"
              onPress={() => setSeats(Math.min(free, 4, seats + 1))}
              disabled={seats >= Math.min(free, 4)}
              style={styles.stepButton}
            />
            <Text style={[styles.lineText, { color: c.textMuted }]}>Total {formatMoney(seats * ride.price)}</Text>
          </View>
          <InlineError message={error} />
          <Button label="Confirmar reserva" icon="checkmark-circle-outline" onPress={handleBook} loading={busy} />
        </>
      ) : (
        <Text style={[styles.lineText, { color: c.textMuted }]}>Esta carona não está disponível para reserva.</Text>
      )}
      {lastCancelled ? (
        <Button label="Remover reserva cancelada do histórico" variant="ghost" compact onPress={() => handleRemove(lastCancelled)} />
      ) : null}
    </Card>
  );
}

/** Ações do motorista dono da carona: editar, cancelar (RN04), excluir (RN04), concluir. */
function DriverActions({ ride, onChanged }: { ride: Ride; onChanged: () => void }) {
  const c = useColors();
  const passengers = useAsyncData(() => bookingRepository.listForRide(ride.id), `bookings/ride/${ride.id}/${ride.seats_taken}/${ride.status}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const future = new Date(ride.departure_at) > new Date();
  const active = ride.status === 'ATIVA';

  async function run(key: string, action: () => Promise<void>, after?: () => void) {
    setBusy(key);
    setError(null);
    try {
      await action();
      if (after) after();
      else onChanged();
    } catch (err) {
      setError(toAppError(err).message);
    } finally {
      setBusy(null);
    }
  }

  async function handleCancel() {
    const msg =
      ride.seats_taken > 0
        ? `As ${ride.seats_taken} reserva(s) confirmada(s) serão canceladas automaticamente.`
        : 'A carona deixará de aparecer na busca.';
    if (!(await confirmAction('Cancelar carona', msg, 'Cancelar carona'))) return;
    run('cancel', async () => {
      await rideRepository.cancel(ride.id);
      await cancelRideReminder(ride.id);
    });
  }

  async function handleDelete() {
    const rule = canDeleteRide(ride);
    if (!rule.ok) {
      setError(rule.message);
      return;
    }
    if (!(await confirmAction('Excluir carona', 'A carona será apagada definitivamente.', 'Excluir'))) return;
    run(
      'delete',
      async () => {
        await rideRepository.remove(ride.id);
        await cancelRideReminder(ride.id);
      },
      () => goBackOr('/caronas'),
    );
  }

  const confirmed = (passengers.data ?? []).filter((b) => b.status === 'CONFIRMADA');

  return (
    <>
      <Card>
        <Text style={[styles.cardTitle, { color: c.text }]}>Passageiros ({confirmed.length})</Text>
        {passengers.loading ? (
          <LoadingState message="Carregando passageiros..." />
        ) : passengers.error ? (
          <Text style={[styles.small, { color: c.danger }]}>{passengers.error}</Text>
        ) : confirmed.length === 0 ? (
          <Text style={[styles.small, { color: c.textMuted }]}>Nenhuma reserva até o momento.</Text>
        ) : (
          confirmed.map((b) => (
            <View key={b.id} style={styles.passenger}>
              <Ionicons name="person-circle-outline" size={28} color={c.primary} />
              <View style={styles.flex}>
                <Text style={[styles.lineText, { color: c.text }]}>{b.passenger?.full_name ?? 'Passageiro'}</Text>
                <Text style={[styles.small, { color: c.textMuted }]}>
                  {b.seats} vaga(s){b.passenger?.phone ? ` · ${maskPhone(b.passenger.phone)}` : ''}
                </Text>
              </View>
            </View>
          ))
        )}
      </Card>

      <InlineError message={error} />
      {active && future ? (
        <>
          <Button
            label="Editar carona"
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push({ pathname: '/carona/form', params: { id: ride.id } })}
          />
          <Button label="Cancelar carona" icon="close-circle-outline" variant="danger" onPress={handleCancel} loading={busy === 'cancel'} />
        </>
      ) : null}
      {active && !future ? (
        <Button
          label="Marcar como concluída"
          icon="flag-outline"
          onPress={() => run('complete', () => rideRepository.complete(ride.id))}
          loading={busy === 'complete'}
        />
      ) : null}
      {ride.seats_taken === 0 ? (
        <Button label="Excluir carona" icon="trash-outline" variant="ghost" onPress={handleDelete} loading={busy === 'delete'} />
      ) : null}
    </>
  );
}

export default function RideDetailScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ride = useAsyncData(() => rideRepository.getById(id), `rides/${id}`);

  if (ride.loading) return <LoadingState message="Carregando carona..." />;
  if (ride.error || !ride.data) return <ErrorState message={ride.error ?? 'Carona não encontrada.'} onRetry={ride.reload} />;

  const r = ride.data;
  const isOwner = r.driver_id === user.id;
  const free = availableSeats(r);

  return (
    <Screen edges={[]} refreshing={ride.refreshing} onRefresh={ride.refresh}>
      {ride.fromCache ? <CacheNotice cachedAt={ride.cachedAt} /> : null}
      <Card>
        <View style={styles.rowBetween}>
          <Text style={[styles.destination, { color: c.primary }]}>PUC Goiás · {campusLabel(r.destination)}</Text>
          <StatusBadge status={r.status} />
        </View>
        <InfoLine icon="time-outline" text={formatDateTime(r.departure_at)} />
        <InfoLine icon="location-outline" text={r.origin_address} />
        <InfoLine icon="people-outline" text={`${free} de ${r.seats_offered} vaga(s) livre(s)`} />
        <InfoLine icon="cash-outline" text={r.price > 0 ? `${formatMoney(r.price)} por passageiro` : 'Carona gratuita'} />
        {r.notes ? <InfoLine icon="chatbubble-ellipses-outline" text={r.notes} /> : null}
        <Button label="Ver ponto de partida no mapa" icon="map-outline" variant="ghost" compact onPress={() => openInMaps(r)} />
      </Card>

      <Card>
        <Text style={[styles.cardTitle, { color: c.text }]}>Motorista e veículo</Text>
        <InfoLine icon="person-outline" text={r.driver?.full_name ?? 'Motorista'} />
        {r.driver?.phone && !isOwner ? <InfoLine icon="call-outline" text={maskPhone(r.driver.phone)} /> : null}
        {r.vehicle ? (
          <InfoLine icon="car-outline" text={`${r.vehicle.brand} ${r.vehicle.model} · ${r.vehicle.color} · ${r.vehicle.plate}`} />
        ) : null}
      </Card>

      {isOwner ? (
        <DriverActions ride={r} onChanged={ride.reload} />
      ) : user.role === 'PASSAGEIRO' ? (
        <PassengerActions ride={r} user={user} onChanged={ride.reload} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  destination: { fontSize: fontSize.lg, fontWeight: '800', flexShrink: 1 },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  lineText: { fontSize: fontSize.sm, flexShrink: 1, lineHeight: 20 },
  small: { fontSize: fontSize.xs, lineHeight: 18 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepButton: { width: 56 },
  stepValue: { fontSize: fontSize.xl, fontWeight: '800', minWidth: 28, textAlign: 'center' },
  passenger: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
