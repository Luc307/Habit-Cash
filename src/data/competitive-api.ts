import type { AnalyticsName } from '../domain/analytics';
import { apiBase, apiUsesSecureTransport } from './api-base';

const playtestActions: Partial<Record<string, AnalyticsName>> = {
  '/create': 'community_created', '/join': 'community_joined', '/start': 'community_started',
  '/ranked/queue': 'ranked_queued', '/ranked/submit': 'ranked_evidence_saved',
};
export const competitiveConfigured = !!apiBase;
export class NetworkError extends Error { constructor(message: string, public status = 0) { super(message); } }
export async function competitiveRequest<T>(path: string, token: string | null, body?: unknown): Promise<T> {
  if (!apiBase) throw new NetworkError('Competitive is not connected yet. Configure the server address for this build.');
  if (!apiUsesSecureTransport()) throw new NetworkError('Competitive requires a secure server address.');
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000);
  const action = process.env.EXPO_PUBLIC_PLAYTEST === '1' && typeof window !== 'undefined' ? playtestActions[path] : undefined;
  try {
    const response = await fetch(`${apiBase}${path}`, { method: body === undefined ? 'GET' : 'POST', credentials: 'include', signal: controller.signal, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json();
    if (!response.ok) throw new NetworkError(result.error ?? 'Request failed. Please retry.', response.status);
    if (action) void import('./analytics').then(({ recordAnalytics }) => recordAnalytics(action)).catch(() => {});
    return result as T;
  } catch (error) {
    if (action) void import('./analytics').then(({ recordAnalytics }) => recordAnalytics('multiplayer_action_failed')).catch(() => {});
    if (error instanceof NetworkError) throw error;
    throw new NetworkError('Cannot reach the server. Your actions stay saved and will sync when you reconnect.');
  }
  finally { clearTimeout(timeout); }
}
