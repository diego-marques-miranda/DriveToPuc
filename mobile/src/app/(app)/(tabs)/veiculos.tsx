import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CacheNotice } from '@/components/OfflineBanner';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { StatusBadge } from '@/components/StatusBadge';
import { useCurrentUser } from '@/context/AuthContext';
import { useAsyncData } from '@/hooks/useAsyncData';
import { vehicleRepository, type VehicleItem } from '@/repositories/vehicleRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';

function VehicleRow({ vehicle }: { vehicle: VehicleItem }) {
  const c = useColors();
  return (
    <Card
      onPress={() => router.push({ pathname: '/veiculo/form', params: { id: vehicle.id } })}
      accessibilityLabel={`${vehicle.brand} ${vehicle.model} ${vehicle.color}, placa ${vehicle.plate}, ${vehicle.seats} lugares`}
      accessibilityHint="Abre a edição do veículo"
    >
      <View style={styles.row}>
        <Ionicons name="car-sport-outline" size={28} color={c.primary} />
        <View style={styles.info}>
          <Text style={[styles.name, { color: c.text }]}>
            {vehicle.brand} {vehicle.model}
          </Text>
          <Text style={[styles.meta, { color: c.textMuted }]}>
            {vehicle.color} · {vehicle.plate} · {vehicle.seats} lugares
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={c.textMuted} />
      </View>
      {vehicle.pendingSync ? <StatusBadge status="PENDENTE" /> : null}
    </Card>
  );
}

export default function VehiclesScreen() {
  const c = useColors();
  const user = useCurrentUser();
  const vehicles = useAsyncData(() => vehicleRepository.listMine(user.id), `vehicles/${user.id}`);

  const header = (
    <View style={styles.header}>
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        Meus veículos
      </Text>
      <Text style={[styles.subtitle, { color: c.textMuted }]}>
        Cadastros e edições feitos sem internet são sincronizados quando a conexão voltar.
      </Text>
      <Button label="Cadastrar veículo" icon="add-circle-outline" onPress={() => router.push('/veiculo/form')} />
      {vehicles.fromCache ? <CacheNotice cachedAt={vehicles.cachedAt} /> : null}
    </View>
  );

  return (
    <Screen scroll={false} contentStyle={styles.noPadding}>
      <FlatList
        data={vehicles.loading || vehicles.error ? [] : (vehicles.data ?? [])}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <VehicleRow vehicle={item} />}
        refreshControl={<RefreshControl refreshing={vehicles.refreshing} onRefresh={vehicles.refresh} tintColor={c.primary} />}
        ListEmptyComponent={
          vehicles.loading ? (
            <LoadingState />
          ) : vehicles.error ? (
            <ErrorState message={vehicles.error} onRetry={vehicles.reload} />
          ) : (
            <EmptyState
              icon="car-sport-outline"
              title="Nenhum veículo cadastrado"
              message="Cadastre um veículo para poder oferecer caronas (RN03)."
            />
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
  subtitle: { fontSize: fontSize.sm, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: '700' },
  meta: { fontSize: fontSize.sm },
});
