import { router } from 'expo-router';
import { Button, Copy, Divider, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
export default function Welcome() {
  const { act } = useStore();
  return <Screen title="You vs. you."><Divider /><Heading>Make it count.</Heading><Copy>Build small habits. Complete real actions. Watch your fictional stock respond.</Copy><Copy>Time lowers the stock, even offline and while you sleep. A run begins only when you choose. You can track without a run.</Copy><Heading>One small action.</Heading><Copy>Try “Read 5 pages” or “Walk for 10 minutes”. Choose your own days. One to three habits is a good start.</Copy><Button onPress={async () => { if (await act(s => { s.onboarded = true; })) router.replace('/editor'); }}>Create my first action</Button><Button onPress={async () => { if (await act(s => { s.onboarded = true; })) router.replace('/rules'); }}>Read the rules</Button><Button quiet onPress={async () => { if (await act(s => { s.onboarded = true; })) router.replace('/'); }}>Skip introduction</Button><Copy small>A fictional habit index. No monetary value. No account required.</Copy></Screen>;
}
