import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { CacheNotice } from '@/components/OfflineBanner';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { useCurrentUser } from '@/context/AuthContext';
import { campusLabel } from '@/domain/campus';
import type { Booking } from '@/domain/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { bookingRepository } from '@/repositories/bookingRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { formatDateTime, formatMoney } from '@/utils/format';

type Tab = 'proximas' | 'historico';

function isUpcoming(b: Booking): boolean {
  return b.status === 'CONFIRMADA' && !!b.ride && b.ride.status === 'ATIVA' && new Date(b.ride.departure_at) > new Date();
}

function BookingItem({ booking }: { booking: Booking }) {
  const c = useColors();
  const ride = booking.ride;
  if (!ride) return null;
  const status = booking.status === 'CANCELADA' || ride.status === 'CANCELADA' ? 'CANCELADA' : booking.status;
  return (
    <Card
      onPress={() => router.push(`/carona/${booking.ride_id}`)}
      accessibilityLabel={`Reserva para PUC ${campusLabel(ride.destination)} em ${formatDateTime(ride.departure_at)}, ${
        booking.seats
      } vaga(s)`}
      accessibilityHint="Abre os detalhes da carona"
    >
      <View style={styles.row}>
        <Text style={[styles.dest, { color: c.primary }]}>PUC · {campusLabel(ride.destination)}</Text>
        <StatusBadge status={status} />
      </View>
      <Text style={[styles.text, { color: c.text }]}>{formatDateTime(ride.departure_at)}</Text>
      <Text style={[styles.text, { color: c.textMuted }]} numberOfLines={1}>
        Saída: {ride.origin_address}
      </Text>
      <Text style={[styles.text, { color: c.textMuted }]}>
        {ride.driver?.full_name} · {booking.seats} vaga(s) · {formatMoney(booking.seats * ride.price)}
      </Text>
    </Card>
  );
}

export default function MyBookingsScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const bookings = useAsyncData(() => bookingRepository.listMine(user.id), `bookings/passenger/${user.id}`);
  const [tab, setTab] = useState<Tab>('proximas');

  const list = useMemo(() => {
    const all = bookings.data ?? [];
    return tab === 'proximas'
      ? all.filter(isUpcoming).sort((a, b) => +new Date(a.ride!.departure_at) - +new Date(b.ride!.departure_at))
      : all.filter((b) => !isUpcoming(b));
  }, [bookings.data, tab]);

  const header = (
    <View style={styles.header}>
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        Minhas reservas
      </Text>
      <View style={styles.tabs} accessibilityRole="radiogroup">
        <Chip label="Próximas" selected={tab === 'proximas'} onPress={() => setTab('proximas')} />
        <Chip label="Histórico" selected={tab === 'historico'} onPress={() => setTab('historico')} />
      </View>
      {bookings.fromCache ? <CacheNotice cachedAt={bookings.cachedAt} /> : null}
    </View>
  );

  return (
    <Screen scroll={false} contentStyle={styles.noPadding}>
      <FlatList
        data={bookings.loading || bookings.error ? [] : list}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <BookingItem booking={item} />}
        refreshControl={<RefreshControl refreshing={bookings.refreshing} onRefresh={bookings.refresh} tintColor={c.primary} />}
        ListEmptyComponent={
          bookings.loading ? (
            <LoadingState />
          ) : bookings.error ? (
            <ErrorState message={bookings.error} onRetry={bookings.reload} />
          ) : tab === 'proximas' ? (
            <EmptyState
              icon="ticket-outline"
              title="Nenhuma reserva futura"
              message="Encontre uma carona para a PUC e reserve sua vaga."
              actionLabel="Buscar carona"
              onAction={() => router.push('/buscar')}
            />
          ) : (
            <EmptyState icon="time-outline" title="Histórico vazio" message="Suas viagens anteriores e reservas canceladas aparecem aqui." />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  noPadding: { padding: 0 },
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  title: { fontSize: fontSize.xxl, fontWeight: '800' },
  tabs: { flexDirection: 'row', gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dest: { fontSize: fontSize.md, fontWeight: '800' },
  text: { fontSize: fontSize.sm },
});
