import { useEffect, useRef, useState } from 'react';
import { Switch, View } from 'react-native';
import { Link } from 'expo-router';
import { competitiveRequest } from '../data/competitive-api';
import { useCompetitive } from '../data/competitive';
import { Copy, Divider, Heading, useTheme } from './ui';

type Preferences = { ranked: boolean; reminder: boolean; time: string };
const defaults: Preferences = { ranked: false, reminder: false, time: '19:00' };
const request = <T,>(path: string, body?: unknown) => competitiveRequest<T>(`/web-push/${path}`, null, body);

function BrowserPreferences({ zone }: { zone?: string }) {
  const { colors } = useTheme();
  const [preferences, setPreferences] = useState(defaults);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const subscription = useRef<PushSubscription | null>(null);
  const applicationServerKey = useRef<Uint8Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!('Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window)) return null;
      await navigator.serviceWorker.register('/notifications-sw.js');
      const worker = await navigator.serviceWorker.ready;
      const currentSubscription = await worker.pushManager.getSubscription();
      const [{ publicKey }, current] = await Promise.all([
        request<{ publicKey: string }>('key'),
        currentSubscription ? request<Preferences>('preferences', { endpoint: currentSubscription.endpoint }) : defaults,
      ]);
      return { worker, currentSubscription, publicKey, current };
    };
    void load().then(result => {
      if (cancelled) return;
      if (!result) { setSupported(false); return; }
      const { worker, currentSubscription, publicKey, current } = result;
      registration.current = worker;
      subscription.current = currentSubscription;
      applicationServerKey.current = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), value => value.charCodeAt(0));
      setPreferences(current);
      setReady(true);
    }).catch(() => { if (!cancelled) setError('Could not load browser alerts. Reopen Settings to retry.'); });
    return () => { cancelled = true; };
  }, []);

  async function save(next: Preferences) {
    const worker = registration.current;
    if (!worker || lock.current) return;
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      const enabled = next.ranked || next.reminder;
      if (enabled && Notification.permission === 'denied') {
        throw new Error('Allow notifications in your browser to turn on alerts.');
      }
      if (enabled && !subscription.current && applicationServerKey.current) {
        subscription.current = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey.current });
      }
      if (subscription.current) {
        const keys = subscription.current.toJSON().keys;
        const saved = await request<Preferences>('preferences', { ...next, endpoint: subscription.current.endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
        setPreferences(saved);
      } else setPreferences(next);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save browser alerts. Try again.');
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }

  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 } as const;
  return <>
    <Divider />
    <Heading>Notifications</Heading>
    {supported ? <>
      <View style={row}><Copy>Ranked alerts</Copy><Switch accessibilityLabel="Ranked alerts" disabled={!ready || saving} value={preferences.ranked} onValueChange={ranked => { void save({ ...preferences, ranked }); }} /></View>
      <View style={row}><Copy>Daily reminder</Copy><Switch accessibilityLabel="Daily reminder" disabled={!ready || saving} value={preferences.reminder} onValueChange={reminder => { void save({ ...preferences, reminder }); }} /></View>
      {preferences.reminder && <View style={row}>
        <Copy>Reminder time{zone ? ` · ${zone}` : ''}</Copy>
        <input type="time" aria-label="Reminder time" required disabled={saving} value={preferences.time} onChange={event => {
          if (event.currentTarget.validity.valid) void save({ ...preferences, time: event.currentTarget.value });
        }} style={{ color: colors.text, background: 'transparent', font: 'inherit', padding: 8, minHeight: 44 }} />
      </View>}
      {error && <View accessibilityRole="alert"><Copy small>{error}</Copy></View>}
    </> : <Copy small>Browser alerts are unavailable here. On iPhone or iPad, add Habit Cash to the Home Screen and reopen it there.</Copy>}
  </>;
}

export function BrowserNotificationSettings({ zone }: { zone?: string }) {
  const account = useCompetitive();
  if (!account.ready) return null;
  if (!account.signedIn) return <>
    <Divider />
    <Heading>Notifications</Heading>
    <Copy small><Link href="/account">Sign in</Link> to enable browser alerts.</Copy>
  </>;
  return <BrowserPreferences zone={zone} />;
}
