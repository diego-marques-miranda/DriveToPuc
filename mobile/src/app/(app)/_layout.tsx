import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { MIN_TOUCH, useColors } from '@/theme/theme';
import { goBackOr } from '@/utils/navigation';

/** Voltar que funciona também quando a tela foi aberta direto pelo link. */
function BackButton() {
  const c = useColors();
  return (
    <Pressable
      onPress={() => goBackOr('/')}
      accessibilityRole="button"
      accessibilityLabel="Voltar"
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name="arrow-back" size={24} color={c.primary} />
    </Pressable>
  );
}

export default function AppLayout() {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.text, fontWeight: '700' },
        contentStyle: { backgroundColor: c.background },
        headerBackVisible: false,
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="carona/[id]" options={{ title: 'Detalhes da carona' }} />
      <Stack.Screen name="carona/form" options={{ title: 'Oferecer carona' }} />
      <Stack.Screen name="veiculo/form" options={{ title: 'Veículo' }} />
    </Stack>
  );
}
