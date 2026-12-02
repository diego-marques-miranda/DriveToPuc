import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CacheNotice } from '@/components/OfflineBanner';
import { RideCard } from '@/components/RideCard';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { useCurrentUser } from '@/context/AuthContext';
import type { Ride } from '@/domain/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { rideRepository } from '@/repositories/rideRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';

type Tab = 'agendadas' | 'anteriores';

const isScheduled = (r: Ride) => r.status === 'ATIVA' && new Date(r.departure_at) > new Date();

export default function MyRidesScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const rides = useAsyncData(() => rideRepository.listByDriver(user.id), `rides/driver/${user.id}`);
  const [tab, setTab] = useState<Tab>('agendadas');

  const list = useMemo(() => {
    const all = rides.data ?? [];
    return tab === 'agendadas'
      ? all.filter(isScheduled).sort((a, b) => +new Date(a.departure_at) - +new Date(b.departure_at))
      : all.filter((r) => !isScheduled(r));
  }, [rides.data, tab]);

  const header = (
    <View style={styles.header}>
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        Minhas caronas
      </Text>
      <Button label="Oferecer nova carona" icon="add-circle-outline" onPress={() => router.push('/carona/form')} />
      <View style={styles.tabs}>
        <Chip label="Agendadas" selected={tab === 'agendadas'} onPress={() => setTab('agendadas')} />
        <Chip label="Anteriores" selected={tab === 'anteriores'} onPress={() => setTab('anteriores')} />
      </View>
      {rides.fromCache ? <CacheNotice cachedAt={rides.cachedAt} /> : null}
    </View>
  );

  return (
    <Screen scroll={false} contentStyle={styles.noPadding}>
      <FlatList
        data={rides.loading || rides.error ? [] : list}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <RideCard ride={item} showStatus onPress={() => router.push(`/carona/${item.id}`)} />}
        refreshControl={<RefreshControl refreshing={rides.refreshing} onRefresh={rides.refresh} tintColor={c.primary} />}
        ListEmptyComponent={
          rides.loading ? (
            <LoadingState />
          ) : rides.error ? (
            <ErrorState message={rides.error} onRetry={rides.reload} />
          ) : tab === 'agendadas' ? (
            <EmptyState icon="car-outline" title="Nenhuma carona agendada" message="Ofereça uma carona e divida os custos da viagem." />
          ) : (
            <EmptyState icon="time-outline" title="Sem caronas anteriores" />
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
});
