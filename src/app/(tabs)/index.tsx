import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, colors, Copy, Divider, Empty, Heading, Screen, styles } from '../../components/ui';
import { Chart } from '../../components/charts';
import { useStore } from '../../data/store';
import { activeRun, chartPoints, complete, dateAt, done, dueAt, money, planFor, replay, versionAt } from '../../domain/model';

export default function Home() {
  const { state, now, busy, act } = useStore();
  const [notice, setNotice] = useState(''), [capItem, setCapItem] = useState<string | null>(null);
  useEffect(() => { if (state && !state.onboarded) router.replace('/welcome'); }, [state]);
  if (!state) return <Screen />;
  const today = dateAt(now, state.zone), plan = planFor(state, today), results = replay(state, now);
  const run = activeRun(state), last = run ?? state.runs.at(-1), result = last ? results[last.id] : null;
  const ended = last && result?.ended !== null;
  const pending = state.items.filter(i => !done(state, i, today) && (i.kind === 'habit' ? plan.entries.some(e => e.item === i.id) : !versionAt(i.versions, today)?.archived && dueAt(i, today) && dueAt(i, today)! <= today)).sort((a, b) => Number(b.kind === 'task' && !!dueAt(b, today) && dueAt(b, today)! < today) - Number(a.kind === 'task' && !!dueAt(a, today) && dueAt(a, today)! < today) || a.created - b.created);
  const gains = Object.assign({}, ...Object.values(results).map(r => r.gains)) as Record<string, number>;
  const used = state.completions.filter(c => c.date === today && !c.undone).reduce((sum, c) => sum + (gains[c.id] ?? 0), 0);
  const check = async (itemId: string) => {
    let message = 'Already tracked.';
    if (await act((s, at) => { const c = complete(s, itemId, at); if (c) { const gain = c.run ? replay(s, at)[c.run].gains[c.id] ?? 0 : 0; message = !c.run ? 'Tracked. No active run.' : gain ? `Saved. +${money(gain)}` : 'Tracked. Daily stock gain reached.'; } })) { setNotice(message); setCapItem(null); }
  };
  return <Screen>
    {result ? <Text accessibilityRole="header" accessibilityLabel={money(result.value)} adjustsFontSizeToFit numberOfLines={1} style={[styles.title, { fontSize: 98, letterSpacing: -3 }]}>{result.value > 0 && result.value < .01 ? '< $0.01' : <>{`$${result.value.toFixed(2).split('.')[0]}`}<Text style={{ fontSize: 44 }}>{` .${result.value.toFixed(2).split('.')[1]}`}</Text></>}</Text> : <Text style={styles.title}>Your move.</Text>}
    <Divider />
    {last ? <Chart points={chartPoints(state, last, now, 7)} zone={last.zone} /> : <Empty title="You vs. you.">Your actions move a fictional stock. Start when you’re ready.</Empty>}
    {!run || ended ? <View style={{ gap: 10 }}><Heading>{last ? 'Run ended.' : 'Make it count.'}</Heading><Copy>{last ? 'Your history stays. Begin again, free.' : 'No time loss until you explicitly start.'}</Copy>{last && <Button onPress={() => router.push({ pathname: '/run', params: { id: last.id } })}>Review run</Button>}<Button onPress={() => router.push('/rules')}>{last ? 'Start new run' : 'Review rules & start'}</Button></View> : null}
    <Divider /><Heading>Today.</Heading>
    {notice ? <View accessibilityLiveRegion="polite"><Copy>{notice}</Copy><Button quiet onPress={() => router.push('/history')}>History & undo</Button></View> : null}
    {capItem && <View style={styles.tile}><Copy>Daily stock gain reached. This will still be tracked.</Copy><Button disabled={busy} onPress={() => { void check(capItem); }}>Track completion</Button><Button quiet onPress={() => setCapItem(null)}>Cancel</Button></View>}
    {pending.map(item => { const category = state.categories.find(c => c.id === (plan.entries.find(e => e.item === item.id)?.category ?? versionAt(item.versions, today)?.category)); return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked: false, disabled: busy }} accessibilityLabel={`Complete ${item.title}`} disabled={busy} onPress={() => { if (used >= 24 && run && !ended) setCapItem(item.id); else void check(item.id); }} style={({ pressed }) => [styles.tile, { flexDirection: 'row', alignItems: 'center', gap: 16, opacity: pressed ? .65 : 1 }]}><View style={{ width: 32, height: 36, borderWidth: 1, borderColor: colors.text, borderRadius: 2 }} /><View style={{ flex: 1, gap: 6 }}><Text style={[styles.subheading, { fontSize: 19 }]}>{item.title}</Text><Copy small>{category?.name} · {item.kind === 'habit' ? 'Habit' : dueAt(item, today)! < today ? 'Overdue task' : 'Due today'}</Copy></View></Pressable>; })}
    {!pending.length && <Empty title={state.items.length ? 'All clear.' : 'Start small.'}>{state.items.length ? 'No open actions planned today. Explore your library or review your history.' : 'One manageable action is enough. Choose your own days.'}</Empty>}
    <Button quiet onPress={() => router.push('/habits')}>Open library</Button>
  </Screen>;
}
