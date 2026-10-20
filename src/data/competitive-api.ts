const BASE = (process.env.EXPO_PUBLIC_COMPETITIVE_API_URL ?? '').replace(/\/$/, '');
export const competitiveConfigured = !!BASE;
export class NetworkError extends Error { constructor(message: string, public status = 0) { super(message); } }
export async function competitiveRequest<T>(path: string, token: string | null, body?: unknown): Promise<T> {
  if (!BASE) throw new NetworkError('Competitive is not connected yet. Configure the server address for this build.');
  if (!__DEV__ && !BASE.startsWith('https://')) throw new NetworkError('Competitive requires a secure server address.');
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${BASE}${path}`, { method: body === undefined ? 'GET' : 'POST', credentials: 'include', signal: controller.signal, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json();
    if (!response.ok) throw new NetworkError(result.error ?? 'Request failed. Please retry.', response.status);
    return result as T;
  } catch (error) { if (error instanceof NetworkError) throw error; throw new NetworkError('Cannot reach the server. Your actions stay saved and will sync when you reconnect.'); }
  finally { clearTimeout(timeout); }
}
