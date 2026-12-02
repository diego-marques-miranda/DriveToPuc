import { StyleSheet, Text, View } from 'react-native';

import type { BookingStatus, RideStatus } from '@/domain/types';
import { fontSize, radius, spacing, useColors } from '@/theme/theme';

const LABELS: Record<RideStatus | BookingStatus | 'PENDENTE', string> = {
  ATIVA: 'Ativa',
  CANCELADA: 'Cancelada',
  CONCLUIDA: 'Concluída',
  CONFIRMADA: 'Confirmada',
  PENDENTE: 'Aguardando sincronização',
};

export function StatusBadge({ status }: { status: RideStatus | BookingStatus | 'PENDENTE' }) {
  const c = useColors();
  const tone =
    status === 'ATIVA' || status === 'CONFIRMADA'
      ? { bg: c.successSoft, fg: c.success }
      : status === 'CANCELADA'
        ? { bg: c.dangerSoft, fg: c.danger }
        : status === 'PENDENTE'
          ? { bg: c.warningSoft, fg: c.warning }
          : { bg: c.surfaceMuted, fg: c.textMuted };

  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]} accessibilityLabel={`Situação: ${LABELS[status]}`}>
      <Text style={[styles.text, { color: tone.fg }]}>{LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  text: { fontSize: fontSize.xs, fontWeight: '700' },
});
