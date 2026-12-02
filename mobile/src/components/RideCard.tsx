import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { campusLabel } from '@/domain/campus';
import { availableSeats } from '@/domain/rules';
import type { Ride } from '@/domain/types';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { formatDateTime, formatMoney } from '@/utils/format';

import { Card } from './Card';
import { StatusBadge } from './StatusBadge';

interface Props {
  ride: Ride;
  onPress: () => void;
  showStatus?: boolean;
}

export function RideCard({ ride, onPress, showStatus = false }: Props) {
  const c = useColors();
  const free = availableSeats(ride);
  const label = `Carona para PUC ${campusLabel(ride.destination)}, saída ${formatDateTime(ride.departure_at)}, de ${
    ride.origin_address
  }, ${free} vaga(s) livre(s), ${formatMoney(ride.price)} por pessoa`;

  return (
    <Card onPress={onPress} accessibilityLabel={label} accessibilityHint="Abre os detalhes da carona">
      <View style={styles.row}>
        <Text style={[styles.destination, { color: c.primary }]}>PUC · {campusLabel(ride.destination)}</Text>
        {showStatus ? <StatusBadge status={ride.status} /> : <Text style={[styles.price, { color: c.text }]}>{formatMoney(ride.price)}</Text>}
      </View>
      <View style={styles.line}>
        <Ionicons name="time-outline" size={16} color={c.textMuted} />
        <Text style={[styles.info, { color: c.text }]}>{formatDateTime(ride.departure_at)}</Text>
      </View>
      <View style={styles.line}>
        <Ionicons name="location-outline" size={16} color={c.textMuted} />
        <Text style={[styles.info, { color: c.text }]} numberOfLines={1}>
          {ride.origin_address}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.meta, { color: c.textMuted }]}>
          {ride.driver?.full_name ?? 'Motorista'} · {ride.vehicle ? `${ride.vehicle.model} ${ride.vehicle.color}` : ''}
        </Text>
        <Text style={[styles.meta, { color: free > 0 ? c.success : c.danger, fontWeight: '700' }]}>
          {free} vaga{free === 1 ? '' : 's'}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  destination: { fontSize: fontSize.md, fontWeight: '800' },
  price: { fontSize: fontSize.lg, fontWeight: '800' },
  info: { fontSize: fontSize.sm, flex: 1 },
  meta: { fontSize: fontSize.xs, flexShrink: 1 },
});
