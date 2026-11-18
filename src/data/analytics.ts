import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { analyticsConsentVersion, type AnalyticsEvent, type AnalyticsName } from '../domain/analytics';
import { readAnalyticsPreference, watchAnalyticsPreference, writeAnalyticsPreference } from './analytics-preference';
import { validPlaytestSource, type PlaytestFeedback } from '../domain/playtest';

type Preference = { status: 'loading' | 'ask' | 'off' } | { status: 'on' | 'withdrawing'; token: string };
const base = (process.env.EXPO_PUBLIC_COMPETITIVE_API_URL ?? '').replace(/\/$/, '');
const platform = Platform.OS;
export const isPlaytest = platform === 'web' && process.env.EXPO_PUBLIC_PLAYTEST === '1';
export const analyticsAvailable = (platform === 'web' || platform === 'android' || platform === 'ios') &&
  !!base && (__DEV__ || base.startsWith('https://'));
const version = process.env.EXPO_PUBLIC_TRACKER_RELEASE ?? Constants.expoConfig?.version ?? 'unknown';
const listeners = new Set<() => void>();
let preference: Preference = { status: 'loading' };
let events: AnalyticsEvent[] = [];
let lastOpen = 0;
let flushInProgress = false;
let changing = false;

function publish(next: Preference) {
  if (next.status !== 'on' || preference.status !== 'on' || preference.token !== next.token) events = [];
  preference = next;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useAnalyticsPreference() {
  return useSyncExternalStore(subscribe, () => preference, () => preference);
}
export const analyticsEnabled = () => preference.status === 'on' && !changing;

async function request(path: string, body: unknown, token?: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetch(`${base}/analytics/${path}`, {
      method: 'POST', credentials: 'omit', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } finally { clearTimeout(timeout); }
}

export function rememberPlaytestSource() {
  if (!isPlaytest || typeof window === 'undefined') return 'direct';
  try {
    const saved = localStorage.getItem('habit-cash-playtest-source');
    if (validPlaytestSource(saved)) return saved;
    const source = new URLSearchParams(window.location.search).get('source');
    if (!validPlaytestSource(source)) return 'direct';
    localStorage.setItem('habit-cash-playtest-source', source);
    return source;
  } catch {
    const source = new URLSearchParams(window.location.search).get('source');
    return validPlaytestSource(source) ? source : 'direct';
  }
}

export async function playtestSurvey(answers?: Record<string, string>) {
  if (!isPlaytest || preference.status !== 'on') throw new Error('Playtest consent is required.');
  const response = await request(answers ? 'playtest-survey' : 'playtest-status', answers ?? {}, preference.token);
  if (!response.ok) throw new Error('Playtest request failed.');
  return await response.json() as { dueAt: number; answered: boolean };
}

export async function sendPlaytestFeedback(feedback: Omit<PlaytestFeedback, 'version'>) {
  if (!isPlaytest || preference.status !== 'on') throw new Error('Playtest consent is required.');
  const response = await request('playtest-feedback', { ...feedback, version }, preference.token);
  if (!response.ok) {
    const result = await response.json() as { error?: string };
    throw new Error(result.error ?? 'Could not save your feedback. Please retry.');
  }
}

export async function setAnalyticsConsent(enabled: boolean) {
  if (changing) return false;
  changing = true;
  try {
    if (enabled) {
      if (!analyticsAvailable || preference.status === 'withdrawing') return false;
      if (preference.status === 'on') return true;
      const response = await request('consent', {
        version: analyticsConsentVersion,
        ...(isPlaytest ? { source: rememberPlaytestSource() } : {}),
      });
      if (!response.ok) return false;
      const { token } = await response.json() as { token: string };
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return false;
      try { await writeAnalyticsPreference(token); }
      catch (error) { void request('withdraw', {}, token).catch(() => {}); throw error; }
      publish({ status: 'on', token });
      changing = false;
      recordOpen(true);
    } else if (preference.status === 'on' || preference.status === 'withdrawing') {
      const { token } = preference;
      publish({ status: 'withdrawing', token });
      try { await writeAnalyticsPreference(`withdraw:${token}`); }
      finally { await withdraw(token); }
    } else {
      try { await writeAnalyticsPreference('off'); }
      finally { publish({ status: 'off' }); }
    }
    return true;
  } catch { return preference.status === 'withdrawing' || (!enabled && preference.status === 'off'); }
  finally { changing = false; }
}

async function withdraw(token: string) {
  const response = await request('withdraw', {}, token);
  if (!response.ok) return;
  if (preference.status === 'withdrawing' && preference.token === token) {
    await writeAnalyticsPreference('off');
    publish({ status: 'off' });
  }
}

export function recordAnalytics(name: AnalyticsName) {
  if (!analyticsEnabled() || (platform !== 'web' && platform !== 'ios' && platform !== 'android')) return;
  const at = Date.now();
  // The event ID deduplicates delivery. The server-issued consent token authorizes it.
  const id = at.toString(36) + Math.random().toString(36).slice(2).padEnd(12, '0');
  events = [...events.slice(-99), { id, name, at, platform, version }];
  if (name === 'app_open' || name === 'intro_open' || events.length >= 25) void flush();
}

function recordOpen(force = false) {
  if (analyticsEnabled() && (force || Date.now() - lastOpen >= 30 * 60_000)) {
    lastOpen = Date.now();
    recordAnalytics('app_open');
  }
}

async function flush() {
  if (!analyticsAvailable || flushInProgress || changing) return;
  flushInProgress = true;
  const current = preference;
  try {
    if (current.status === 'withdrawing') { await withdraw(current.token); return; }
    if (current.status !== 'on') return;
    events = events.filter(event => event.at >= Date.now() - 23 * 3600_000);
    const batch = events.slice(0, 25);
    if (!batch.length) return;
    const response = await request('events', { events: batch }, current.token);
    if (preference !== current || changing) return;
    if (response.status === 401) {
      await setAnalyticsConsent(false);
    } else if (response.ok || response.status === 400) {
      const delivered = new Set(batch.map(event => event.id));
      events = events.filter(event => !delivered.has(event.id));
    }
  } catch { /* Retry while the app is open. */ }
  finally { flushInProgress = false; }
}

async function restorePreference() {
  if (!analyticsAvailable) { publish({ status: 'off' }); return; }
  try {
    const saved = await readAnalyticsPreference();
    if (changing) return;
    if (saved && /^[a-f0-9]{64}$/.test(saved)) {
      if (preference.status !== 'on' || preference.token !== saved) publish({ status: 'on', token: saved });
    } else if (saved && /^withdraw:[a-f0-9]{64}$/.test(saved)) {
      publish({ status: 'withdrawing', token: saved.slice(9) });
    } else publish({ status: saved === 'off' ? 'off' : 'ask' });
  } catch { publish({ status: 'off' }); }
}

export function startAnalytics() {
  if (!analyticsAvailable) { publish({ status: 'off' }); return; }
  const restore = () => { void restorePreference().then(() => { recordOpen(); void flush(); }); };
  restore();
  const stopWatching = watchAnalyticsPreference(restore);
  const subscription = AppState.addEventListener('change', state => {
    if (state === 'active') recordOpen();
    void flush();
  });
  const timer = setInterval(() => { void flush(); }, 5000);
  return () => { clearInterval(timer); subscription.remove(); stopWatching(); };
}
