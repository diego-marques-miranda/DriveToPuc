import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { fontSize, spacing, useColors } from '@/theme/theme';

import { Button } from './Button';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function LoadingState({ message = 'Carregando...' }: { message?: string }) {
  const c = useColors();
  return (
    <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={message}>
      <ActivityIndicator size="large" color={c.primary} />
      <Text style={[styles.text, { color: c.textMuted }]}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  icon = 'file-tray-outline',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={56} color={c.textMuted} accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
        {title}
      </Text>
      {message ? <Text style={[styles.text, { color: c.textMuted }]}>{message}</Text> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = useColors();
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={56} color={c.danger} />
      <Text style={[styles.title, { color: c.text }]}>Algo deu errado</Text>
      <Text style={[styles.text, { color: c.textMuted }]}>{message}</Text>
      {onRetry ? <Button label="Tentar novamente" icon="refresh" onPress={onRetry} style={styles.action} /> : null}
    </View>
  );
}

/** Mensagem de erro em linha (formulários). */
export function InlineError({ message }: { message: string | null }) {
  const c = useColors();
  if (!message) return null;
  return (
    <View
      style={[styles.inline, { backgroundColor: c.dangerSoft, borderColor: c.danger }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
    >
      <Ionicons name="alert-circle" size={20} color={c.danger} />
      <Text style={[styles.inlineText, { color: c.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, minHeight: 260 },
  title: { fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { fontSize: fontSize.sm, textAlign: 'center', lineHeight: 20 },
  action: { marginTop: spacing.sm, alignSelf: 'stretch' },
  inline: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', padding: spacing.md, borderRadius: 10, borderWidth: 1 },
  inlineText: { flex: 1, fontSize: fontSize.sm, lineHeight: 20 },
});
