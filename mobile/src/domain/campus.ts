import type { Campus } from './types';

export const CAMPUS_OPTIONS: { value: Campus; label: string }[] = [
  { value: 'AREA_I', label: 'Área I' },
  { value: 'AREA_II', label: 'Área II' },
  { value: 'AREA_III', label: 'Área III' },
  { value: 'AREA_IV', label: 'Área IV' },
  { value: 'AREA_V', label: 'Área V' },
];

export function campusLabel(campus: Campus): string {
  return CAMPUS_OPTIONS.find((option) => option.value === campus)?.label ?? campus;
}
