import { useState } from 'react';
import { View } from 'react-native';
import { analyticsAvailable, isPlaytest, setAnalyticsConsent, useAnalyticsPreference } from '../data/analytics';
import { Button, Copy, Divider, Heading } from './ui';
import { Link } from 'expo-router';

export function AnalyticsChoice() {
  const { status } = useAnalyticsPreference();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!analyticsAvailable || status === 'loading') return null;

  const change = async (enabled: boolean) => {
    setBusy(true);
    setError(false);
    setError(!await setAnalyticsConsent(enabled));
    setBusy(false);
  };
  return <><Divider />
    {isPlaytest && <Link href="/playtest-feedback">Give playtest feedback</Link>}
    <Button quiet onPress={() => setExpanded(value => !value)}>{expanded ? 'Hide analytics options' : 'Optional analytics'}</Button>
    {expanded && <View style={{ gap: 12 }}>
      <Heading>Help improve Habit Cash</Heading>
      {isPlaytest && <Copy small>Sharing includes your invite source, app version, optional written feedback and day-14 answers.</Copy>}
      <Copy small>Share which steps you reach and which actions fail, with your platform and app version. We use a random code for this app installation. Habit names, account details and photos stay out of analytics.</Copy>
      <Copy small>Optional for adults 18+. You can turn it off and remove active analytics in Settings.</Copy>
      {status === 'withdrawing' ? <Copy small>Sharing is off. Removal will retry when you reconnect.</Copy>
        : status === 'on' ? <Button quiet disabled={busy} onPress={() => { void change(false); }}>Stop sharing and remove analytics</Button>
        : <Button disabled={busy} onPress={() => { void change(true); }}>I’m 18 or older and agree to share</Button>}
      {error && <Copy small>Could not update analytics. Check your connection and try again.</Copy>}
    </View>}
  </>;
}
