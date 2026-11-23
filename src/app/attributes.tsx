import { Button, Copy, Heading, Screen } from '../components/ui';
import { Radar } from '../components/charts';
import { useStore } from '../data/store';
import { addDays, attributes, AXES, dateAt } from '../domain/model';
import { router } from 'expo-router';
export default function Attributes() {
  const { state, now } = useStore();
  if (!state) return <Screen back title="Attributes" />;
  const today = dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity), counts = attributes(state, today);
  return <Screen back title="Attributes"><Copy>{addDays(today, -27)} – {today} · {state.zone}</Copy><Radar counts={counts} />{AXES.map(a => <Copy key={a}>{a}: {counts[a].planned ? `${counts[a].completed}/${counts[a].planned} planned actions · ${Math.round(counts[a].completed / counts[a].planned * 100)}%` : 'No data — no planned actions'}</Copy>)}<Heading>Plan fulfillment.</Heading><Copy>Each planned habit counts once, including today. Rest days do not count. Tasks move your stock, but do not affect these attributes. Past actions retain their original category and axis.</Copy><Button quiet onPress={() => router.push('/categories')}>Manage categories</Button></Screen>;
}
