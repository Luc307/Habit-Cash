import { router } from 'expo-router';
import { useFirstUseTour } from '../components/first-use-tour';
import { Button, Copy, Screen } from '../components/ui';
import { useStore } from '../data/store';

export default function Settings() {
  const tour = useFirstUseTour();
  const { state } = useStore();
  return <Screen back title="App information" backFallback="/account" showAccount={false}>
    <Copy small>Planning zone: {state?.zone}. Version 1.0.0 · Data schema 1.</Copy>
    <Button quiet onPress={() => router.push('/rules')}>Stock rules</Button>
    <Button quiet onPress={tour.replay}>Replay introduction</Button>
  </Screen>;
}
