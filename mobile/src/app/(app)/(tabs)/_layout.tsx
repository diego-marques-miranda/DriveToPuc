import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useCurrentUser } from '@/context/AuthContext';
import { useColors } from '@/theme/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };
}

/** Abas visíveis conforme o perfil (R2): cada perfil enxerga apenas as suas funções. */
export default function TabsLayout() {
  const c = useColors();
  const user = useCurrentUser();
  const isDriver = user.role === 'MOTORISTA';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, minHeight: 60 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen
        name="buscar"
        options={{ title: 'Buscar', tabBarIcon: icon('search-outline'), href: isDriver ? null : undefined }}
      />
      <Tabs.Screen
        name="reservas"
        options={{ title: 'Reservas', tabBarIcon: icon('ticket-outline'), href: isDriver ? null : undefined }}
      />
      <Tabs.Screen
        name="caronas"
        options={{ title: 'Caronas', tabBarIcon: icon('car-outline'), href: isDriver ? undefined : null }}
      />
      <Tabs.Screen
        name="veiculos"
        options={{ title: 'Veículos', tabBarIcon: icon('construct-outline'), href: isDriver ? undefined : null }}
      />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: icon('person-circle-outline') }} />
    </Tabs>
  );
}
