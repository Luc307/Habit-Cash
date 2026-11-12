const key = 'tracker-analytics-v1';
export const readAnalyticsPreference = async () => localStorage.getItem(key);
export const writeAnalyticsPreference = async (value: string) => { localStorage.setItem(key, value); };
export function watchAnalyticsPreference(listener: () => void) {
  const change = (event: StorageEvent) => { if (event.key === key || event.key === null) listener(); };
  window.addEventListener('storage', change);
  return () => window.removeEventListener('storage', change);
}
