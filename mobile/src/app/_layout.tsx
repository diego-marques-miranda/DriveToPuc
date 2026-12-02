import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorState, LoadingState } from '@/components/StateViews';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ConnectivityProvider } from '@/context/ConnectivityContext';
import { spacing, useColors } from '@/theme/theme';

/** No navegador, limita a largura para simular a tela de um celular. */
function MobileFrame({ children }: { children: ReactNode }) {
  const c = useColors();
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={[styles.webOuter, { backgroundColor: c.surfaceMuted }]}>
      <View style={[styles.webPhone, { backgroundColor: c.background, borderColor: c.border }]}>{children}</View>
    </View>
  );
}

function RootNavigator() {
  const c = useColors();
  const { session, profile, initializing, profileError, reloadProfile, signOut } = useAuth();

  if (initializing || (session && !profile && !profileError)) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background }]}>
        <LoadingState message="Preparando o Drive-To-PUC..." />
      </View>
    );
  }

  if (session && !profile && profileError) {
    return (
      <View style={[styles.fill, { backgroundColor: c.background, padding: spacing.lg }]}>
        <ErrorState message={profileError} onRetry={reloadProfile} />
        <Button label="Sair da conta" variant="ghost" onPress={signOut} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ConnectivityProvider>
          <MobileFrame>
            <StatusBar style="auto" />
            <RootNavigator />
          </MobileFrame>
        </ConnectivityProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  webOuter: { flex: 1, alignItems: 'center' },
  webPhone: { flex: 1, width: '100%', maxWidth: 430, borderLeftWidth: 1, borderRightWidth: 1, overflow: 'hidden' },
});
