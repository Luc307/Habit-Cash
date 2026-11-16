import { router } from 'expo-router';
import { Switch, View } from 'react-native';
import { useFirstUseTour } from '../components/first-use-tour';
import { Button, Copy, Divider, Heading, Screen } from '../components/ui';
import { AnalyticsChoice } from '../components/analytics-choice';
import { useStore } from '../data/store';
import { BrowserNotificationSettings } from '../components/browser-notification-settings';

export default function Settings() {
  const tour = useFirstUseTour();
  const { state, busy, act } = useStore();
  return <Screen back title="Settings">
    <Button quiet onPress={() => router.push('/rules')}>Stock rules</Button>
    <Button quiet onPress={() => router.push('/account')}>Your account</Button>
    <Copy small>Planning zone: {state?.zone}. Version 1.0.0 · Data schema 1.</Copy>
    <Divider />
    <Heading>Feedback</Heading>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 }}><Copy>Sounds</Copy><Switch accessibilityLabel="Sounds" disabled={busy} value={state?.preferences.sounds !== false} onValueChange={value => { void act(s => { s.preferences.sounds = value; }); }} /></View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 }}><Copy>Haptics</Copy><Switch accessibilityLabel="Haptics" disabled={busy} value={state?.preferences.haptics !== false} onValueChange={value => { void act(s => { s.preferences.haptics = value; }); }} /></View>
    <Copy small>Sounds follow the device silent switch where supported.</Copy>
    <BrowserNotificationSettings zone={state?.zone} />
    <Divider />
    <Button quiet onPress={tour.replay}>Replay introduction</Button>
    <AnalyticsChoice />
  </Screen>;
}
