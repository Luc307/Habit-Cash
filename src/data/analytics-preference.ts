import storage from 'expo-sqlite/kv-store';

const key = 'tracker-analytics-v1';
export const readAnalyticsPreference = () => storage.getItemAsync(key);
export const writeAnalyticsPreference = (value: string) => storage.setItemAsync(key, value);
export const watchAnalyticsPreference = (_listener: () => void) => () => {};
