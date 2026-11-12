import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Confirm, Copy, Divider, Heading, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { boundaryFor, addDays, canEditCompletionDate, dateAt, done, money, planFor, replay, undo, versionAt } from '../domain/model';
const signedMoney = (value: number) => `${value < 0 ? '−' : '+'}${money(Math.abs(value))}`;
export default function History() {
  const { styles } = useTheme();
  const { state, now, busy, act } = useStore();
  const [offset, setOffset] = useState(0), [confirm, setConfirm] = useState<string | null>(null);
  if (!state) return <Screen back title="History" />;
  const today = dateAt(now, state.zone, boundaryFor(state)), date = addDays(today, -offset), plan = planFor(state, date), results = replay(state, now);
  const gains = Object.assign({}, ...Object.values(results).map(r => r.gains)) as Record<string, number>;
  const events = state.completions.filter(c => c.date === date).sort((a, b) => b.at - a.at);
  const dayLoss = state.runs.reduce((sum, run) => {
    const from = Math.max(run.start, plan.start), to = Math.min(now, plan.end, results[run.id].ended ?? Infinity);
    if (to <= from) return sum;
    const before = from === run.start ? 0 : replay(state, from)[run.id].loss;
    const after = replay(state, to)[run.id];
    return sum + after.loss - before;
  }, 0);
  return <Screen back title="History"><Heading>{date}</Heading><Copy small>{state.zone}</Copy><View style={styles.row}><Button onPress={() => setOffset(offset + 1)}>Previous day</Button>{offset > 0 && <Button onPress={() => setOffset(offset - 1)}>Next day</Button>}</View>
    {date < today && !canEditCompletionDate(date, today) && <Copy small>Only today and yesterday can be edited.</Copy>}
    <Heading>Planned</Heading>{plan.entries.length ? plan.entries.map(e => {
      const item = state.items.find(i => i.id === e.item)!;
      const quit = (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
      const status = quit ? done(state, item, date) ? 'Relapse' : date < today ? 'Clean day' : 'Open' : done(state, item, date) ? 'Completed' : date === today ? 'Open' : 'Missed';
      return <Copy key={e.item}>{item.title} · {status} · {e.axis}</Copy>;
    }) : <Copy>No actions planned.</Copy>}
    <Copy>Automatic movement this day: {signedMoney(-dayLoss)}</Copy><Heading>Actions</Heading>{!events.length && <Copy>No actions recorded this day.</Copy>}{events.map(c => <View key={c.id} style={styles.tile}><Copy>{state.items.find(i => i.id === c.item)?.title}</Copy><Copy small>{c.quitOutcome === 'relapse' ? 'Relapse · ' : c.quitOutcome === 'milestone' ? 'Clean-day reward · ' : ''}{new Date(c.at).toLocaleTimeString(undefined, { timeZone: state.zone })} · {c.undone ? `Undone at ${new Date(c.undone).toLocaleString(undefined, { timeZone: state.zone })}` : c.rewardUnit === 'percent' ? `${(c.reward ?? 5) < 0 ? '−' : '+'}${Math.abs(c.reward ?? 5)}% · ${signedMoney(gains[c.id] ?? 0)}` : signedMoney(gains[c.id] ?? 0)} · {c.run ? `Run ${state.runs.findIndex(r => r.id === c.run) + 1}` : 'No active run'}</Copy>{!c.undone && c.quitOutcome !== 'milestone' && canEditCompletionDate(date, today) && <Button quiet disabled={busy} onPress={() => setConfirm(c.id)}>{c.quitOutcome === 'relapse' ? 'Undo relapse' : 'Undo completion'}</Button>}</View>)}
    {confirm && <Confirm title="Undo action?" action="Undo & recalculate" onCancel={() => setConfirm(null)} onConfirm={async () => { if (await act((s, at) => undo(s, confirm, at))) setConfirm(null); }}>This removes the recorded gain or penalty and recalculates clean-day rewards, stock, charts and streaks. Ended runs stay ended.</Confirm>}
    <Divider /><Heading>Runs</Heading>{[...state.runs].reverse().map(r => { const result = results[r.id], gain = Object.values(result.gains).reduce((a, b) => a + b, 0); return <View key={r.id} style={styles.tile}><Button quiet onPress={() => router.push({ pathname: '/run', params: { id: r.id } })}>Run {state.runs.findIndex(a => a.id === r.id) + 1} · {result.ended === null ? 'Active' : 'Ended'}</Button><Copy small>Net actions {signedMoney(gain)} · Automatic movement {signedMoney(-result.loss)} · {money(result.value)}</Copy></View>; })}
  </Screen>;
}
