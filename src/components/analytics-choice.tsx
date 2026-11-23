import { useState } from 'react';
import { View } from 'react-native';
import { analyticsAvailable, isPlaytest, setAnalyticsConsent, useAnalyticsPreference } from '../data/analytics';
import { SettingRow, SettingSwitch } from './setting-row';
import { Confirm, FieldError } from './ui';

export function AnalyticsChoice() {
  const { status } = useAnalyticsPreference();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!analyticsAvailable || status === 'loading') return null;

  const change = async (enabled: boolean) => {
    setConfirming(false);
    setBusy(true);
    setError('');
    if (!await setAnalyticsConsent(enabled)) setError('Could not save data sharing. Try again.');
    setBusy(false);
  };

  return <View style={{ gap: 8 }}>
    <SettingRow label="Data sharing" description={status === 'withdrawing'
      ? 'Sharing is off. Removal will retry when you reconnect.'
      : 'Optional app usage analytics · Ages 18+'}>
      <SettingSwitch accessibilityLabel="Data sharing" value={status === 'on'}
        disabled={busy || confirming || status === 'withdrawing'} onValueChange={enabled => {
          setError('');
          if (enabled) setConfirming(true);
          else void change(false);
        }} />
    </SettingRow>
    {confirming && <Confirm title="Share app usage?" action="I’m 18 or older and agree"
      onCancel={() => setConfirming(false)} onConfirm={() => { void change(true); }}>
      Share app activity, errors, platform and app version using a random installation ID. Habit names, account details and photos stay private.
      {isPlaytest ? ' Playtest sharing includes invite source, submitted feedback and survey answers.' : ''}
      {' Turning sharing off removes active analytics.'}
    </Confirm>}
    <FieldError>{error}</FieldError>
  </View>;
}
