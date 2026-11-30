import { competitionPlanning, preserveDeviceState } from '../domain/account';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as Network from 'expo-network';
import { useStore } from './store';
import { clearSession, readSession, saveSession } from './session';
import { competitiveConfigured, competitiveRequest, NetworkError } from './competitive-api';
import { CONTENT_POLICY } from '../domain/content-rules';
import { emptyState, id, touch } from '../domain/model';
import { syncAccount } from './account-sync';
import { applyCourseEffects, localRunOffer, type Community, type CompetitiveSnapshot, type CourseEffect } from '../domain/competitive';

type Preview = { name: string; duration: number; count: number; code: string };
type ReportError = (message: string) => void;
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Please retry.';
type CompetitiveContext = {
  ready: boolean; signedIn: boolean; busy: boolean; offline: boolean; error: string; configured: boolean;
  refresh: () => Promise<boolean>; conflict: boolean; resolve: (choice: 'device' | 'account') => Promise<boolean>; submit: (path: string, body: Record<string, unknown>, onError: ReportError) => Promise<'signed-in' | 'ok' | null>;
  perform: (path: string, body: Record<string, unknown>, onError?: ReportError) => Promise<boolean>;
  develop: (action: string, target?: string) => Promise<boolean>;
  rename: (username: string) => Promise<string | null>;
  removeDeviceAccount: (owner: string) => Promise<boolean>;
  request: <T>(path: string, body?: Record<string, unknown>) => Promise<T>;
  acceptContentRules: () => Promise<void>;
  result: (community: string) => Promise<Community | null>; preview: (code: string, onError: ReportError) => Promise<Preview | null>; logout: (remove?: boolean) => Promise<boolean>;
};
const Context = createContext<CompetitiveContext>(null!);
export const useCompetitive = () => useContext(Context);
export function CompetitiveProvider({ children }: { children: ReactNode }) {

  const [conflict, setConflict] = useState(false);
  const { state, update, accountUpdate } = useStore();
  const [ready, setReady] = useState(false), [signedIn, setSignedIn] = useState(false), [busy, setBusy] = useState(false), [offline, setOffline] = useState(false), [error, setError] = useState('');
  const stateRef = useRef(state), token = useRef<string | null>(null), lock = useRef(false), booted = useRef(false);
  const refreshing = useRef<Promise<void> | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);
  const commitAccount = useCallback(async (change: (s: NonNullable<typeof state>) => void | NonNullable<typeof state>) => {
    let next: NonNullable<typeof state> | null = null;
    const saved = await accountUpdate(s => { next = change(s) ?? s; return next; });
    if (saved && next) stateRef.current = next;
    return saved;
  }, [accountUpdate]);
  const saveSnapshot = useCallback(async (snapshot: CompetitiveSnapshot, receipts: { id: string; error: string | null }[] = []) => {
    const saved = await update(s => {
      const previous = s.competitive;
      if (previous && previous.account !== snapshot.user.id && previous.outbox.length) throw Error('Sign in to the previous account to sync its pending actions first.');
      const local = previous?.account === snapshot.user.id ? previous : { account: snapshot.user.id, linkedRun: null, outbox: [], seen: [], rejected: [] };
      const acknowledged = new Set(receipts.map(r => r.id));
      s.competitive = { ...local, linkedRun: snapshot.linkedRun, snapshot, outbox: local.outbox.filter(e => !acknowledged.has(e.id)), rejected: [...local.rejected, ...receipts.filter(r => r.error).map(r => ({ id: r.id, message: r.error! }))].slice(-30) };
      applyCourseEffects(s, snapshot.effects);
      touch(s, Math.max(Date.now(), s.lastSeen), false);
      stateRef.current = s;
    });
    if (!saved) throw Error('Could not save the server response. Retry to finish synchronization.');
    setSignedIn(true); setOffline(false); setError('');
  }, [update]);
  const failed = (e: unknown, report: ReportError = setError) => { if (e instanceof NetworkError && e.status === 401) setSignedIn(false); setOffline(e instanceof NetworkError && e.status === 0); report(errorMessage(e)); };
  const refresh = useCallback(async (onError?: ReportError) => {
    if (lock.current || !competitiveConfigured) return false;
    lock.current = true;
    let mutationApplied = false;
    let finished!: () => void;
    refreshing.current = new Promise<void>(resolve => { finished = resolve; });
    try {
      const local = stateRef.current?.competitive;
      // Identify the session before sending any account-scoped queued events.
      const snapshot = await competitiveRequest<CompetitiveSnapshot>('/me', token.current);
      if (stateRef.current?.cloud && stateRef.current.cloud.account !== snapshot.user.id) {
        setSignedIn(false);
        throw Error('A different account is signed in in another tab. Sign in to the account that owns this device’s data.');
      }
      if (local && local.account !== snapshot.user.id && local.outbox.length) throw Error('Sign in to the previous account to sync its pending actions first.');
      const events = local?.account === snapshot.user.id ? [...local.outbox] : [];
      await saveSnapshot(snapshot);
      for (let offset = 0; offset < events.length; offset += 100) {
        const result = await competitiveRequest<{ snapshot: CompetitiveSnapshot; receipts: { id: string; error: string | null }[] }>('/sync', token.current, { events: events.slice(offset, offset + 100), planning: stateRef.current ? competitionPlanning(stateRef.current) : undefined });
        await saveSnapshot(result.snapshot, result.receipts);
      }
      if (local?.account === snapshot.user.id && local.mutation) {
        const pending = local.mutation;
        try {
          const result = await competitiveRequest<CompetitiveSnapshot>(pending.path, token.current, pending.body);
          await saveSnapshot(result);
          mutationApplied = true;
          if (!await update(s => { if (s.competitive && s.competitive.mutation?.body.requestId === pending.body.requestId) delete s.competitive.mutation; })) throw Error('Could not save the action. Retry.');
        } catch (e) {
          if (e instanceof NetworkError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) await update(s => { if (s.competitive) delete s.competitive.mutation; });
          throw e;
        }
      }
      setConflict(!await syncAccount(snapshot.user.id, token.current, () => stateRef.current, commitAccount));
      return true;
    } catch (e) {
      // A first visit has no session yet; an anonymous /me response is expected.
      if (e instanceof NetworkError && e.status === 401 && !token.current && !stateRef.current?.competitive) {
        setSignedIn(false); setOffline(false); setError('');
      } else if (e instanceof NetworkError && e.status === 0) {
        setOffline(true);
        if (!mutationApplied) onError?.(errorMessage(e));
      } else failed(e, mutationApplied ? undefined : onError);
      return false;
    }
    finally { lock.current = false; refreshing.current = null; finished(); }
  }, [saveSnapshot, update, commitAccount]);
  useEffect(() => {
    if (!state || booted.current) return; booted.current = true;
    void (async () => {
      try { token.current = await readSession(); if (state.competitive?.snapshot && (token.current || Platform.OS === 'web')) setSignedIn(true); await refresh(); }
      catch (e) { failed(e); }
      finally { setReady(true); }
    })();
  }, [state, refresh]);
  useEffect(() => {
    if (!ready || !signedIn) return;
    const subscription = Network.addNetworkStateListener(network => { if (network.isConnected === false || network.isInternetReachable === false) setOffline(true); else if (AppState.currentState === 'active') void refresh(); });
    const foreground = AppState.addEventListener('change', status => { if (status === 'active') void refresh(); });
    // Foreground-only retry also covers Wi-Fi connections without internet access.
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 15000);
    return () => { subscription.remove(); foreground.remove(); clearInterval(timer); };
  }, [ready, signedIn, refresh]);
  const pendingCount = state?.competitive?.outbox.length ?? 0;
  const dirty = state?.cloud?.dirty;
  useEffect(() => {
    if (!ready || !signedIn || (!pendingCount && (!dirty || conflict))) return;
    const timer = setTimeout(() => { void refresh(); }, pendingCount ? 0 : 1500);
    return () => clearTimeout(timer);
  }, [ready, signedIn, pendingCount, dirty, conflict, refresh]);
  const submit: CompetitiveContext['submit'] = async (path, body, onError) => {
    await refreshing.current;
    if (lock.current) { onError('Another account action is in progress. Please retry.'); return null; }
    lock.current = true; setBusy(true); setError('');
    let authenticated = false;
    try {
      const result = await competitiveRequest<{ token?: string; snapshot?: CompetitiveSnapshot }>(path, null, body);

      if (result.token && result.snapshot) {
        const owner = stateRef.current?.cloud?.account;
        if (owner && owner !== result.snapshot.user.id) throw Error('This device still has data from another account. Remove the previous account from this device, then try again.');
        await saveSession(result.token); token.current = result.token;
        await saveSnapshot(result.snapshot);
        authenticated = true;
        setConflict(!await syncAccount(result.snapshot.user.id, token.current, () => stateRef.current, commitAccount));
        return 'signed-in';
      }
      return 'ok';
    } catch (e) { failed(e, authenticated ? setError : onError); return authenticated ? 'signed-in' : null; }
    finally { lock.current = false; setBusy(false); }
  };
  const resolve = async (choice: 'device' | 'account') => {
    await refreshing.current;
    const user = stateRef.current?.competitive?.account;
    if (lock.current || !user) return false;
    lock.current = true; setBusy(true);
    try {
      if (choice === 'account' && stateRef.current?.competitive?.outbox.length) throw Error('Refresh to synchronize pending competitive actions first.');
      const synced = await syncAccount(user, token.current, () => stateRef.current, commitAccount, choice);
      setConflict(!synced); setError(''); return synced;
    } catch (e) { failed(e); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const perform: CompetitiveContext['perform'] = async (path, body, onError) => {
    await refreshing.current;
    const report = onError ?? setError;
    if (lock.current) { report('Another account action is in progress. Please retry.'); return false; }
    const pending = stateRef.current?.competitive?.mutation;
    if (pending && pending.path !== path) { report('A previous action is awaiting confirmation. Refresh your account, then try again.'); return false; }
    lock.current = true; setBusy(true);
    const runOffer = (path === '/create' || path === '/join') && stateRef.current ? localRunOffer(stateRef.current, Date.now()) : null;
    const mutation = pending ?? { path, body: { ...body, ...(runOffer ? { runOffer } : {}), requestId: id() } };
    if (!await update(s => { if (!s.competitive) throw Error('Sign in first.'); s.competitive.mutation = mutation; })) { lock.current = false; setBusy(false); return false; }
    // State publication can lag a React render; use the durable mutation directly.
    if (stateRef.current?.competitive) stateRef.current = { ...stateRef.current, competitive: { ...stateRef.current.competitive, mutation } };
    lock.current = false;
    try { return await refresh(onError); } finally { setBusy(false); }
  };
  const acceptContentRules = async () => {
    await refreshing.current;
    const owner = stateRef.current?.competitive?.account;
    if (!owner || (!token.current && Platform.OS !== 'web')) throw Error('Sign in to agree.');
    if (lock.current) throw Error('Account sync is in progress. Try again.');
    lock.current = true;
    setBusy(true);
    try {
      const rules = await competitiveRequest<{ policy: string; accepted: boolean }>('/safety/accept', token.current, { policy: CONTENT_POLICY, requestId: id() });
      if (!rules.accepted || rules.policy !== CONTENT_POLICY) throw Error('Reopen Habit Cash to load the latest content rules.');
      if (!await update(s => {
        if (s.competitive?.account !== owner || !s.competitive.snapshot) throw Error('Your account changed. Try again.');
        s.competitive.snapshot.contentRules = { policy: rules.policy, accepted: true };
      })) throw Error('Could not save your agreement on this device. Try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const develop = async (action: string, target?: string) => {
    await refreshing.current;
    if (lock.current || !stateRef.current?.competitive) return false;
    if (stateRef.current.competitive.outbox.length || stateRef.current.competitive.mutation) {
      setError('Refresh to sync pending actions before using test controls.'); return false;
    }
    lock.current = true; setBusy(true); setError('');
    try {
      const snapshot = await competitiveRequest<CompetitiveSnapshot>('/dev-tools', token.current, { action, target, community: stateRef.current.competitive.snapshot?.community?.id });
      await saveSnapshot(snapshot); return true;
    } catch (e) { failed(e); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const rename = async (username: string): Promise<string | null> => {
    await refreshing.current;
    if (lock.current) return 'Another account action is in progress. Please retry.';
    lock.current = true; setBusy(true);
    try {
      const snapshot = await competitiveRequest<CompetitiveSnapshot>('/account-name', token.current, { username });
      await saveSnapshot(snapshot);
      return null;
    } catch (error) { return error instanceof Error ? error.message : 'Could not change your account name. Please retry.'; }
    finally { lock.current = false; setBusy(false); }
  };
  const preview: CompetitiveContext['preview'] = async (code, onError) => {
    await refreshing.current;
    if (lock.current) { onError('Another account action is in progress. Please retry.'); return null; }
    lock.current = true; setBusy(true);
    try { const result = await competitiveRequest<Preview>('/preview', token.current, { code }); setError(''); return result; }
    catch (e) { failed(e, onError); return null; } finally { lock.current = false; setBusy(false); }
  };
  const result = async (community: string) => {
    await refreshing.current;
    if (lock.current) return null; lock.current = true; setBusy(true);
    try { const result = await competitiveRequest<Community>('/result', token.current, { community }); setError(''); return result; }
    catch (e) { failed(e); return null; } finally { lock.current = false; setBusy(false); }
  };
  const removeDeviceAccount = async (owner: string) => {
    await refreshing.current;
    if (lock.current || signedIn) return false;
    lock.current = true; setBusy(true); setError('');
    try {
      await clearSession(); token.current = null;
      const saved = await commitAccount(s => {
        if ((s.cloud?.account ?? s.competitive?.account) !== owner) throw Error('The linked account changed. Please try again.');
        return preserveDeviceState(emptyState(), s);
      });
      if (!saved) throw Error('Could not remove the previous account from this device. Please retry.');
      setSignedIn(false); setConflict(false); setOffline(false);
      return true;
    } catch (e) { failed(e); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const logout = async (remove = false) => {
    await refreshing.current;
    if (lock.current) return false;
    if (!await refresh()) return false;
    if (conflict || stateRef.current?.cloud?.dirty) { setError('Resolve the sync conflict and save your changes before signing out.'); return false; }
    if (stateRef.current?.competitive?.outbox.length) { setError('Sync pending actions before signing out.'); return false; }
    lock.current = true; setBusy(true);
    try {
      const result = await competitiveRequest<{ effects?: CourseEffect[] }>(remove ? '/delete-account' : '/logout', token.current, {});
      await clearSession(); token.current = null;
      if (!await update(s => {
        applyCourseEffects(s, result.effects ?? []);
        delete s.competitive; touch(s, Math.max(Date.now(), s.lastSeen), false);
      })) throw Error('Could not clear local account data. Please retry.');
      if (!await commitAccount(s => preserveDeviceState(emptyState(), s))) throw Error('Could not clear account data on this device. Retry signing out.');
      setSignedIn(false); setConflict(false); setError(''); return true;
    } catch (e) { failed(e); return false; } finally { lock.current = false; setBusy(false); }
  };
  return <Context.Provider value={{ ready, signedIn, busy, offline, error, configured: competitiveConfigured, conflict, resolve, refresh, submit, perform, acceptContentRules, develop, rename, preview, result, logout, removeDeviceAccount, request: <T,>(path: string, body?: Record<string, unknown>) => competitiveRequest<T>(path, token.current, body) }}>{children}</Context.Provider>;
}
