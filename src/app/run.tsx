import { router, useLocalSearchParams } from 'expo-router';
import { Button, Copy, Heading, Screen } from '../components/ui';
import { Chart } from '../components/charts';
import { useStore } from '../data/store';
import { chartPoints, money, replay } from '../domain/model';
export default function RunReview() {
  const { id } = useLocalSearchParams<{ id?: string }>(); const { state, now } = useStore();
  const run = state?.runs.find(r => r.id === id) ?? state?.runs.at(-1);
  if (!run || !state) return <Screen back title="Run"><Copy>No run yet.</Copy></Screen>;
  const result = replay(state, now)[run.id], gains = Object.values(result.gains).reduce((a, b) => a + b, 0);
  return <Screen back title={result.ended === null ? 'Your run.' : 'Run ended.'}><Heading>{money(result.value)}</Heading><Chart points={chartPoints(state, run, now, 90)} zone={run.zone} /><Copy>Started {new Date(run.start).toLocaleString(undefined, { timeZone: run.zone })}</Copy>{result.ended !== null && <Copy>Ended {new Date(result.ended).toLocaleString(undefined, { timeZone: run.zone })}</Copy>}<Copy>Initial {money(run.rules.initial)} · Net actions {gains < 0 ? '−' : '+'}{money(Math.abs(gains))} · Automatic movement {result.loss > 0 ? '−' : '+'}{money(Math.abs(result.loss))}</Copy><Copy>{state.completions.filter(c => c.run === run.id && !c.undone).length} actions recorded. Rules v{run.rules.version} · {run.zone}.</Copy><Button onPress={() => router.push('/history')}>Review history</Button>{result.ended !== null && <Button onPress={() => router.push('/rules')}>Start new run</Button>}</Screen>;
}
