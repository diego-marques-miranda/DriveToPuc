import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { CacheNotice } from '@/components/OfflineBanner';
import { RideCard } from '@/components/RideCard';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { CAMPUS_OPTIONS } from '@/domain/campus';
import { DEFAULT_FILTERS, applyRideFilters, countActiveFilters } from '@/domain/rideFilters';
import type { RideFilters, SortOption } from '@/domain/types';
import { useAsyncData } from '@/hooks/useAsyncData';
import { rideRepository } from '@/repositories/rideRepository';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { toYmd } from '@/utils/format';

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'departure', label: 'Horário' },
  { value: 'price', label: 'Menor preço' },
  { value: 'seats', label: 'Mais vagas' },
];
const PRICE_OPTIONS = [5, 10, 15];

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.filterRow}>
      <Text style={[styles.filterLabel, { color: c.textMuted }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

export default function SearchScreen() {
  const c = useColors();
  const rides = useAsyncData(() => rideRepository.listAvailable(), 'rides/available');
  const [filters, setFilters] = useState<RideFilters>(DEFAULT_FILTERS);
  const update = (patch: Partial<RideFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const [{ today, tomorrow }] = useState(() => {
    const now = new Date();
    const next = new Date(now);
    next.setDate(now.getDate() + 1);
    return { today: toYmd(now), tomorrow: toYmd(next) };
  });
  const results = useMemo(() => applyRideFilters(rides.data ?? [], filters), [rides.data, filters]);
  const activeCount = countActiveFilters(filters);

  const header = (
    <View style={styles.header}>
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        Buscar carona
      </Text>
      <TextField
        label="Buscar por bairro, endereço ou motorista"
        value={filters.search}
        onChangeText={(search) => update({ search })}
        placeholder="Ex.: Setor Bueno"
        returnKeyType="search"
        autoCorrect={false}
      />
      <FilterRow label="Destino">
        <Chip label="Todos" selected={filters.destination === null} onPress={() => update({ destination: null })} />
        {CAMPUS_OPTIONS.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            selected={filters.destination === o.value}
            onPress={() => update({ destination: o.value })}
          />
        ))}
      </FilterRow>
      <FilterRow label="Dia">
        <Chip label="Qualquer dia" selected={filters.date === null} onPress={() => update({ date: null })} />
        <Chip label="Hoje" selected={filters.date === today} onPress={() => update({ date: today })} />
        <Chip label="Amanhã" selected={filters.date === tomorrow} onPress={() => update({ date: tomorrow })} />
      </FilterRow>
      <FilterRow label="Preço máximo">
        <Chip label="Qualquer" selected={filters.maxPrice === null} onPress={() => update({ maxPrice: null })} />
        {PRICE_OPTIONS.map((p) => (
          <Chip key={p} label={`Até R$ ${p}`} selected={filters.maxPrice === p} onPress={() => update({ maxPrice: p })} />
        ))}
      </FilterRow>
      <FilterRow label="Ordenar por">
        {SORT_OPTIONS.map((o) => (
          <Chip key={o.value} label={o.label} selected={filters.sort === o.value} onPress={() => update({ sort: o.value })} />
        ))}
      </FilterRow>
      {rides.fromCache ? <CacheNotice cachedAt={rides.cachedAt} /> : null}
      {!rides.loading && !rides.error ? (
        <Text style={[styles.count, { color: c.textMuted }]} accessibilityLiveRegion="polite">
          {results.length} carona(s) encontrada(s)
          {activeCount > 0 ? ` · ${activeCount} filtro(s) ativo(s)` : ''}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Screen scroll={false} contentStyle={styles.noPadding}>
      <FlatList
        data={rides.loading || rides.error ? [] : results}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <RideCard ride={item} onPress={() => router.push(`/carona/${item.id}`)} />}
        refreshControl={<RefreshControl refreshing={rides.refreshing} onRefresh={rides.refresh} tintColor={c.primary} />}
        ListEmptyComponent={
          rides.loading ? (
            <LoadingState message="Buscando caronas..." />
          ) : rides.error ? (
            <ErrorState message={rides.error} onRetry={rides.reload} />
          ) : (
            <EmptyState
              icon="car-outline"
              title="Nenhuma carona encontrada"
              message={
                activeCount > 0 || filters.search
                  ? 'Tente remover alguns filtros ou buscar outro termo.'
                  : 'Ainda não há caronas disponíveis. Puxe a tela para baixo para atualizar.'
              }
              actionLabel={activeCount > 0 || filters.search ? 'Limpar filtros' : undefined}
              onAction={() => setFilters(DEFAULT_FILTERS)}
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
  filterRow: { gap: spacing.xs },
  filterLabel: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  count: { fontSize: fontSize.sm },
});
