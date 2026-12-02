import { Stack } from 'expo-router';

import { useColors } from '@/theme/theme';

export default function AppLayout() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.text, fontWeight: '700' },
        contentStyle: { backgroundColor: c.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="carona/[id]" options={{ title: 'Detalhes da carona' }} />
      <Stack.Screen name="carona/form" options={{ title: 'Oferecer carona' }} />
      <Stack.Screen name="veiculo/form" options={{ title: 'Veículo' }} />
    </Stack>
  );
}
