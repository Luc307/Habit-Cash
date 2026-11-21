export const apiBase = (process.env.EXPO_PUBLIC_COMPETITIVE_API_URL ?? '').replace(/\/$/, '');

export function apiUsesSecureTransport() {
  return __DEV__ || apiBase.startsWith('https://') ||
    (apiBase === '/api' && typeof window !== 'undefined' && window.location?.protocol === 'https:');
}
