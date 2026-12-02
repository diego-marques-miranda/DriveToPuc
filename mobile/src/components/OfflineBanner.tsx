import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useConnectivity } from '@/context/ConnectivityContext';
import { fontSize, spacing, useColors } from '@/theme/theme';
import { formatDateTime } from '@/utils/format';

/** Aviso global de ausência de conexão e do resultado da sincronização (R5). */
export function OfflineBanner() {
  const c = useColors();
  const { online, syncMessage, dismissSyncMessage } = useConnectivity();

  if (!online) {
    return (
      <View style={[styles.banner, { backgroundColor: c.warningSoft }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Ionicons name="cloud-offline-outline" size={18} color={c.warning} />
        <Text style={[styles.text, { color: c.text }]}>
          Você está offline. Mostrando dados salvos no aparelho.
        </Text>
      </View>
    );
  }

  if (syncMessage) {
    return (
      <Pressable
        onPress={dismissSyncMessage}
        accessibilityRole="button"
        accessibilityLabel={`${syncMessage} Toque para fechar.`}
        style={[styles.banner, { backgroundColor: c.successSoft }]}
      >
        <Ionicons name="sync-outline" size={18} color={c.success} />
        <Text style={[styles.text, { color: c.text }]}>{syncMessage}</Text>
        <Ionicons name="close" size={18} color={c.textMuted} />
      </Pressable>
    );
  }

  return null;
}

/** Indica que a lista exibida veio do cache local. */
export function CacheNotice({ cachedAt }: { cachedAt: string | null }) {
  const c = useColors();
  if (!cachedAt) return null;
  return (
    <View style={[styles.notice, { backgroundColor: c.surfaceMuted }]}>
      <Ionicons name="time-outline" size={16} color={c.textMuted} />
      <Text style={[styles.noticeText, { color: c.textMuted }]}>Dados salvos em {formatDateTime(cachedAt)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  text: { flex: 1, fontSize: fontSize.sm },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: 8 },
  noticeText: { fontSize: fontSize.xs },
});
