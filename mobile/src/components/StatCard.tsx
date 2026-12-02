import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fontSize, radius, spacing, useColors } from '@/theme/theme';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}

/** Indicador numérico do painel (visão consolidada - R9). */
export function StatCard({ icon, label, value }: Props) {
  const c = useColors();
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Ionicons name={icon} size={22} color={c.primary} />
      <Text style={[styles.value, { color: c.text }]}>{value}</Text>
      <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  value: { fontSize: fontSize.xl, fontWeight: '800' },
  label: { fontSize: fontSize.xs, lineHeight: 16 },
});
