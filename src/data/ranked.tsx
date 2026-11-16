import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { AppState } from 'react-native';
import { useCompetitive } from './competitive';
import { useStore } from './store';
import { id } from '../domain/model';
import type { RankedSnapshot } from '../domain/ranked';
import { enableRankedNotifications, listenRankedNotifications } from './ranked-notifications';

const RankedContext = createContext<ReturnType<typeof useRankedState>>(null!);
export function RankedProvider({ children }: { children: ReactNode }) {
  const account = useCompetitive(), { state } = useStore();
  const owner = account.signedIn ? state?.competitive?.account : undefined;
  return <RankedSession key={owner ?? 'signed-out'}>{children}</RankedSession>;
}
function RankedSession({ children }: { children: ReactNode }) { return <RankedContext.Provider value={useRankedState()}>{children}</RankedContext.Provider>; }
export const useRanked = () => useContext(RankedContext);
function useRankedState() {
  const account = useCompetitive(), { state } = useStore();
  const owner = account.signedIn ? state?.competitive?.account : undefined;
  const [snapshot, setSnapshot] = useState<RankedSnapshot | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const accountRef = useRef(account), ownerRef = useRef(owner), lock = useRef(false);
  const generation = useRef(0);
  const [seen, setSeen] = useState(() => new Set<string>());
  const acknowledgements = useRef(new Map<string, { kind: 'match' | 'result'; match: string; requestId: string; sending: boolean }>());
  useEffect(() => listenRankedNotifications(() => router.push('/competitive')), []);
  useEffect(() => () => { ownerRef.current = undefined; generation.current++; }, []);
  useEffect(() => { accountRef.current = account; ownerRef.current = owner; }, [account, owner]);
  const syncSeen = useCallback(() => {
    if (!ownerRef.current || AppState.currentState !== 'active') return;
    for (const [key, notice] of acknowledgements.current) {
      if (notice.sending) continue;
      notice.sending = true;
      const { kind, match, requestId } = notice;
      void accountRef.current.request('/ranked/seen', { kind, match, requestId })
        .then(() => { acknowledgements.current.delete(key); })
        .catch(() => { notice.sending = false; });
    }
  }, []);
  const markSeen = useCallback((kind: 'match' | 'result', match: string) => {
    const key = `${kind}:${match}`;
    if (acknowledgements.current.has(key)) return;
    acknowledgements.current.set(key, { kind, match, requestId: id(), sending: false });
    setSeen(seen => new Set(seen).add(key));
    syncSeen();
  }, [syncSeen]);
  const refresh = useCallback(async () => {
    const expected = ownerRef.current;
    if (!expected || lock.current || AppState.currentState !== 'active') return;
    syncSeen();
    const version = ++generation.current;
    try {
      const next = await accountRef.current.request<RankedSnapshot>('/ranked/me');
      if (ownerRef.current === expected && version === generation.current) { setSnapshot(next); setError(''); }
    } catch (error) { if (ownerRef.current === expected && version === generation.current) setError(error instanceof Error ? error.message : 'Could not refresh. Try again.'); }
  }, [syncSeen]);
  useEffect(() => {
    if (!owner) return;
    void refresh();
    const timer = setInterval(() => { void refresh(); }, 5000);
    const foreground = AppState.addEventListener('change', status => { if (status === 'active') void refresh(); });
    return () => { clearInterval(timer); foreground.remove(); };
  }, [owner, refresh]);
  const act = async (path: string, body: Record<string, unknown> = {}) => {
    if (lock.current || !owner) return false;
    const expected = owner;
    generation.current++;
    lock.current = true; setBusy(true); setError('');
    try {
      const next = await accountRef.current.request<RankedSnapshot>(path, { ...body, requestId: body.requestId ?? id() });
      if (ownerRef.current !== expected) return false;
      setSnapshot(next);
      void accountRef.current.refresh();
      return true;
    } catch (error) { if (ownerRef.current === expected) setError(error instanceof Error ? error.message : 'Could not save. Try again.'); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const unreadMatchId = snapshot?.unread && snapshot.match && !seen.has(`match:${snapshot.match.id}`) ? snapshot.match.id : null;
  const unreadResultIds = snapshot?.unreadResultIds?.filter(match => !seen.has(`result:${match}`)) ?? [];
  const enableNotifications = async () => {
    const expected = owner;
    try {
      const token = await enableRankedNotifications();
      if (token && ownerRef.current === expected) await accountRef.current.request('/ranked/push-token', { token, requestId: id() });
    } catch { setError('System notifications are unavailable. Your match will still appear in Competitive.'); }
  };
  return { snapshot, unreadMatchId, unreadResultIds, markSeen, busy, error, act, refresh, enableNotifications };
}
