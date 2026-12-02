import { StyleSheet, Text, View } from 'react-native';

import type { CampusCount } from '@/domain/stats';
import { fontSize, radius, spacing, useColors } from '@/theme/theme';

import { Card } from './Card';

/** Gráfico de barras horizontais com a distribuição de viagens por campus (R9). */
export function CampusChart({ title, data }: { title: string; data: CampusCount[] }) {
  const c = useColors();
  const max = Math.max(...data.map((d) => d.count), 1);
  const total = data.reduce((sum, d) => sum + d.count, 0);
  const summary = data.map((d) => `${d.label}: ${d.count}`).join(', ');

  return (
    <Card>
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        {title}
      </Text>
      {total === 0 ? (
        <Text style={[styles.empty, { color: c.textMuted }]}>Ainda não há viagens para exibir.</Text>
      ) : (
        <View style={styles.chart} accessible accessibilityLabel={`${title}. ${summary}`}>
          {data.map((item) => (
            <View key={item.campus} style={styles.row}>
              <Text style={[styles.label, { color: c.textMuted }]}>{item.label}</Text>
              <View style={[styles.track, { backgroundColor: c.surfaceMuted }]}>
                <View
                  style={[
                    styles.bar,
                    { backgroundColor: c.primary, width: `${(item.count / max) * 100}%`, minWidth: item.count > 0 ? 4 : 0 },
                  ]}
                />
              </View>
              <Text style={[styles.value, { color: c.text }]}>{item.count}</Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700' },
  empty: { fontSize: fontSize.sm },
  chart: { gap: spacing.sm, marginTop: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 64, fontSize: fontSize.xs, fontWeight: '600' },
  track: { flex: 1, height: 14, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
  value: { width: 24, textAlign: 'right', fontSize: fontSize.sm, fontWeight: '700' },
});
