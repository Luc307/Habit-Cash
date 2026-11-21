import { useState } from 'react';
import { View } from 'react-native';
import { analyticsAvailable, isPlaytest, setAnalyticsConsent, useAnalyticsPreference } from '../data/analytics';
import { Button, Copy, Divider, Heading, Screen } from './ui';
import { Link } from 'expo-router';

export function AnalyticsChoice({ firstUse = false }: { firstUse?: boolean }) {
  const { status } = useAnalyticsPreference();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!analyticsAvailable || status === 'loading') return null;

  const change = async (enabled: boolean) => {
    setBusy(true);
    setError(false);
    setError(!await setAnalyticsConsent(enabled));
    setBusy(false);
  };
  const copy = <View style={{ gap: 12 }}>
    <Heading>Help improve Habit Cash</Heading>
    <Copy small>Share which steps you reach and which actions fail, with your platform and app version. We use a random code for this app installation. Habit names, account details and photos stay out of analytics.</Copy>
    {isPlaytest && <Copy small>In this playtest, sharing includes your invite source, multiplayer steps, written feedback you send and optional day-14 survey answers.</Copy>}
    {isPlaytest && <Link href="/playtest-feedback">Give playtest feedback</Link>}
    <Copy small>Optional for adults 18+. You can turn it off and remove active analytics in Settings.</Copy>
    {status === 'withdrawing' ? <Copy small>Sharing is off. Removal will retry when you reconnect.</Copy>
      : status === 'on' ? <Button quiet disabled={busy} onPress={() => { void change(false); }}>Stop sharing and remove analytics</Button>
      : <Button disabled={busy} onPress={() => { void change(true); }}>I’m 18 or older and agree to share</Button>}
    {firstUse && <Button quiet disabled={busy} onPress={() => { void change(false); }}>Continue without sharing</Button>}
    {error && <Copy small>Could not update analytics. Check your connection and try again.</Copy>}
  </View>;
  return firstUse ? <Screen title="Optional analytics" showAccount={false}>{copy}</Screen> : <><Divider />{copy}</>;
}
