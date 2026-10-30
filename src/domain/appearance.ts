export type Appearance = 'light' | 'dark';

/** Manual choice wins; local clock is only a fallback for unavailable device appearance. */
export function resolveAppearance(override: Appearance | undefined, device: string | null | undefined, localTime: Date): Appearance {
  if (override) return override;
  if (device === 'light' || device === 'dark') return device;
  const hour = localTime.getHours();
  return hour >= 7 && hour < 19 ? 'light' : 'dark';
}
