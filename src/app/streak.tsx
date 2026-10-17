import { router } from 'expo-router';
import { Button, Copy, Divider, Empty, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { dateAt, streak } from '../domain/model';
export default function Streak() {
  const { state, now, act } = useStore();
  return <Screen back title="Streak"><Divider /><Copy>Consecutive completed planned days. Rest days are neutral. Today’s open habit only breaks a streak after the day ends.</Copy>{state?.items.filter(i => i.kind === 'habit').map(i => <Button key={i.id} selected={state.preferences.habit === i.id} onPress={() => { void act(s => { s.preferences.habit = i.id; }); }}>{i.title} · {streak(state, i.id, dateAt(now, state.zone))}</Button>)}{!state?.items.some(i => i.kind === 'habit') && <Empty title="Start with one habit.">Choose something small enough to repeat.</Empty>}<Heading>Your pace.</Heading><Copy>A streak records actions. It does not measure your worth.</Copy><Button onPress={() => router.push('/editor')}>Create habit</Button></Screen>;
}
