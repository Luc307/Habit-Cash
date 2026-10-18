import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Confirm, Copy, Divider, Heading, Screen, styles } from '../components/ui';
import { useStore } from '../data/store';
import { addDays, dateAt, money, planFor, replay, undo } from '../domain/model';
export default function History() {
  const { state, now, busy, act } = useStore(); const [offset, setOffset] = useState(0), [confirm, setConfirm] = useState<string | null>(null);
  if (!state) return <Screen back title="History" />;
  const today = dateAt(now, state.zone), date = addDays(today, -offset), plan = planFor(state, date), results = replay(state, now);
  const gains = Object.assign({}, ...Object.values(results).map(r => r.gains)) as Record<string, number>;
  const events = state.completions.filter(c => c.date === date).sort((a, b) => b.at - a.at);
  const dayLoss = state.runs.reduce((sum, run) => {
    const from = Math.max(run.start, plan.start), to = Math.min(now, plan.end, results[run.id].ended ?? Infinity);
    if (to <= from) return sum;
    const before = from === run.start ? run.rules.initial : replay(state, from)[run.id].value;
    const after = replay(state, to)[run.id];
    const gains = state.completions.filter(c => c.run === run.id && (from === run.start ? c.at >= from : c.at > from) && c.at <= to && !c.undone).reduce((total, c) => total + (after.gains[c.id] ?? 0), 0);
    return sum + Math.max(0, before + gains - after.value);
  }, 0);
  return <Screen back title="History"><Divider /><Heading>{date}</Heading><Copy small>{state.zone}</Copy><View style={styles.row}><Button onPress={() => setOffset(offset + 1)}>Previous day</Button>{offset > 0 && <Button onPress={() => setOffset(offset - 1)}>Next day</Button>}</View>
    <Heading>Planned</Heading>{plan.entries.length ? plan.entries.map(e => <Copy key={e.item}>{state.items.find(i => i.id === e.item)?.title} · {state.completions.some(c => c.item === e.item && c.date === date && !c.undone) ? 'Completed' : date === today ? 'Open' : 'Missed'} · {e.axis}</Copy>) : <Copy>No habits planned.</Copy>}
    <Copy>Time loss this day: −{money(dayLoss)}</Copy><Heading>Completions</Heading>{!events.length && <Copy>No completions this day.</Copy>}{events.map(c => <View key={c.id} style={styles.tile}><Copy>{state.items.find(i => i.id === c.item)?.title}</Copy><Copy small>{new Date(c.at).toLocaleTimeString('en', { timeZone: state.zone })} · {c.undone ? `Undone at ${new Date(c.undone).toLocaleString('en', { timeZone: state.zone })}` : c.rewardUnit === 'percent' ? `+${c.reward ?? 5}% · +${money(gains[c.id] ?? 0)}` : `+${money(gains[c.id] ?? 0)}`} · {c.run ? `Run ${state.runs.findIndex(r => r.id === c.run) + 1}` : 'No active run'}</Copy>{!c.undone && date <= today && <Button quiet disabled={busy} onPress={() => setConfirm(c.id)}>Undo completion</Button>}</View>)}
    {confirm && <Confirm title="Undo completion?" action="Undo & recalculate" onCancel={() => setConfirm(null)} onConfirm={async () => { if (await act((s, at) => undo(s, confirm, at))) setConfirm(null); }}>This removes its stock gain. Run and chart values are recalculated. Your run may reach zero earlier and end. Ended runs stay ended.</Confirm>}
    <Divider /><Heading>Runs</Heading>{[...state.runs].reverse().map(r => { const result = results[r.id], gain = Object.values(result.gains).reduce((a, b) => a + b, 0); return <View key={r.id} style={styles.tile}><Button quiet onPress={() => router.push({ pathname: '/run', params: { id: r.id } })}>Run {state.runs.findIndex(a => a.id === r.id) + 1} · {result.ended === null ? 'Active' : 'Ended'}</Button><Copy small>Gains +{money(gain)} · Time loss −{money(r.rules.initial + gain - result.value)} · {money(result.value)}</Copy></View>; })}
  </Screen>;
}
