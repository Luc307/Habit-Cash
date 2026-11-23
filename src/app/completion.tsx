import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Copy, Heading, Screen } from '../components/ui';
import { useStore } from '../data/store';
import { addDays, dateAt, opportunities } from '../domain/model';
export default function Completion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, now } = useStore(); const [offset, setOffset] = useState(0);
  if (!state) return <Screen back title="Completion" />;
  const item = state.items.find(i => i.id === id);
  if (!item) return <Screen back title="Completion"><Copy>Habit not found.</Copy></Screen>;
  const end = addDays(dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity), -offset), rows = opportunities(state, id, addDays(end, -27), end);
  return <Screen back title="Completion"><Heading>{item.title}</Heading><Copy>{state.zone}. All dates include the current week.</Copy>{rows.reverse().map(r => <Copy key={r.date}>{r.date} · {!r.exists ? 'Not yet created' : !r.planned ? 'Not planned' : r.relapsed ? 'Relapse' : r.completed ? item.kind === 'quit' ? 'Clean day' : 'Completed' : r.date === dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity) ? 'Open today' : 'Missed'}</Copy>)}<Button onPress={() => setOffset(offset + 28)}>Previous 28 days</Button>{offset > 0 && <Button onPress={() => setOffset(Math.max(0, offset - 28))}>Newer dates</Button>}</Screen>;
}
