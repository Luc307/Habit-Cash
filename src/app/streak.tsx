import { router } from 'expo-router';
import { Button, Copy, Empty, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { dateAt, streak } from '../domain/model';
export default function Streak() {
  const { state, now, act } = useStore();
  return <Screen back title="Streak"><Copy>Habits count completed planned days. Quit counts finished clean days; a relapse resets the count. Today stays open until 4:00 a.m..</Copy>{state?.items.filter(i => i.kind !== 'task' && !i.deleted && !i.versions.at(-1)!.archived).map(i => <Button key={i.id} selected={state.preferences.habit === i.id} onPress={() => { void act(s => { s.preferences.habit = i.id; }); }}>{i.title} · {streak(state, i.id, dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity))}</Button>)}{!state?.items.some(i => i.kind !== 'task' && !i.deleted && !i.versions.at(-1)!.archived) && <Empty title="Start with one habit.">Choose something small enough to repeat.</Empty>}<Heading>Your pace.</Heading><Copy>A streak records actions. It does not measure your worth.</Copy><Button onPress={() => router.push('/editor')}>Create habit</Button></Screen>;
}
