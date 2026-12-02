import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { CampusChart } from '@/components/CampusChart';
import { CacheNotice } from '@/components/OfflineBanner';
import { RideCard } from '@/components/RideCard';
import { Screen } from '@/components/Screen';
import { StatCard } from '@/components/StatCard';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { useCurrentUser } from '@/context/AuthContext';
import { driverStats, passengerStats } from '@/domain/stats';
import type { Profile } from '@/domain/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { bookingRepository } from '@/repositories/bookingRepository';
import { rideRepository } from '@/repositories/rideRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { firstName, formatMoney } from '@/utils/format';

function SectionTitle({ children }: { children: string }) {
  const c = useColors();
  return (
    <Text style={[styles.section, { color: c.text }]} accessibilityRole="header">
      {children}
    </Text>
  );
}

function MutedText({ children }: { children: string }) {
  const c = useColors();
  return <Text style={[styles.muted, { color: c.textMuted }]}>{children}</Text>;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function DriverDashboard({ user }: { user: Profile }) {
  const rides = useAsyncData(() => rideRepository.listByDriver(user.id), `rides/driver/${user.id}`);

  if (rides.loading) return <LoadingState message="Carregando seu painel..." />;
  if (rides.error) return <ErrorState message={rides.error} onRetry={rides.reload} />;

  const stats = driverStats(rides.data ?? []);
  return (
    <>
      {rides.fromCache ? <CacheNotice cachedAt={rides.cachedAt} /> : null}
      <View style={styles.grid}>
        <StatCard icon="car-outline" label="Caronas ativas" value={String(stats.activeRides)} />
        <StatCard icon="people-outline" label="Vagas reservadas" value={String(stats.reservedSeats)} />
        <StatCard icon="checkmark-done-outline" label="Passageiros transportados" value={String(stats.passengersTransported)} />
        <StatCard icon="cash-outline" label="Custos rateados" value={formatMoney(stats.estimatedRevenue)} />
      </View>
      <Button label="Oferecer carona" icon="add-circle-outline" onPress={() => router.push('/carona/form')} />
      <SectionTitle>Próxima carona</SectionTitle>
      {stats.nextRide ? (
        <RideCard ride={stats.nextRide} onPress={() => router.push(`/carona/${stats.nextRide!.id}`)} />
      ) : (
        <MutedText>Você não tem caronas agendadas.</MutedText>
      )}
      <CampusChart title="Caronas oferecidas por campus" data={stats.byCampus} />
    </>
  );
}

function PassengerDashboard({ user }: { user: Profile }) {
  const bookings = useAsyncData(() => bookingRepository.listMine(user.id), `bookings/passenger/${user.id}`);

  if (bookings.loading) return <LoadingState message="Carregando seu painel..." />;
  if (bookings.error) return <ErrorState message={bookings.error} onRetry={bookings.reload} />;

  const stats = passengerStats(bookings.data ?? []);
  return (
    <>
      {bookings.fromCache ? <CacheNotice cachedAt={bookings.cachedAt} /> : null}
      <View style={styles.grid}>
        <StatCard icon="ticket-outline" label="Reservas ativas" value={String(stats.activeBookings)} />
        <StatCard icon="flag-outline" label="Viagens realizadas" value={String(stats.completedTrips)} />
        <StatCard icon="wallet-outline" label="Total gasto" value={formatMoney(stats.totalSpent)} />
        <StatCard icon="trending-down-outline" label="Economia vs. app de transporte" value={formatMoney(stats.estimatedSavings)} />
      </View>
      <Button label="Buscar carona" icon="search-outline" onPress={() => router.push('/buscar')} />
      <SectionTitle>Próxima viagem</SectionTitle>
      {stats.nextBooking?.ride ? (
        <RideCard ride={stats.nextBooking.ride} onPress={() => router.push(`/carona/${stats.nextBooking!.ride_id}`)} />
      ) : (
        <MutedText>Você não tem reservas futuras.</MutedText>
      )}
      <CampusChart title="Suas viagens por campus" data={stats.byCampus} />
    </>
  );
}

export default function HomeScreen() {
  const user = useCurrentUser();
  const isDriver = user.role === 'MOTORISTA';

  return (
    <Screen
      title={`${greeting()}, ${firstName(user.full_name)}!`}
      subtitle={isDriver ? 'Perfil: Motorista' : 'Perfil: Passageiro'}
    >
      {isDriver ? <DriverDashboard user={user} /> : <PassengerDashboard user={user} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  section: { fontSize: fontSize.lg, fontWeight: '700', marginTop: spacing.sm },
  muted: { fontSize: fontSize.sm },
});
