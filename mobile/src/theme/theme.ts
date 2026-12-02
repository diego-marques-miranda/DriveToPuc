import { useColorScheme } from 'react-native';

// Paleta com contraste AA (>= 4.5:1) entre texto e fundo nos dois temas (R11).
const light = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#E8EDF5',
  border: '#CBD3E1',
  text: '#121826',
  textMuted: '#4A5568',
  primary: '#0B3D91',
  primaryText: '#FFFFFF',
  primarySoft: '#DCE6F7',
  accent: '#B45309',
  success: '#166534',
  successSoft: '#DCFCE7',
  danger: '#B42318',
  dangerText: '#FFFFFF',
  dangerSoft: '#FDE8E7',
  warning: '#8A5A00',
  warningSoft: '#FFF4D6',
};

const dark: typeof light = {
  background: '#0E131C',
  surface: '#171E2B',
  surfaceMuted: '#222B3B',
  border: '#334155',
  text: '#F1F5F9',
  textMuted: '#A8B3C4',
  primary: '#8DB4FF',
  primaryText: '#0B1A33',
  primarySoft: '#1E2E4D',
  accent: '#F5A524',
  success: '#6EE7A0',
  successSoft: '#123222',
  danger: '#FF8A80',
  dangerText: '#1A0806',
  dangerSoft: '#3A1715',
  warning: '#FFD166',
  warningSoft: '#3A2E10',
};

export type Colors = typeof light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 };
/** Área mínima de toque recomendada pelo Material Design (48dp). */
export const MIN_TOUCH = 48;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}
