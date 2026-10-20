import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Divider, Heading, Icon, Screen, styles } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { Chart } from '../../components/charts';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { activeRun, addDays, chartPoints, dateAt, done, dueAt, money, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';

export default function Home() {
  const { state, now, act } = useStore();
  const feedback = useFeedback();
  const [stockWidth, setStockWidth] = useState(320);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  if (!state) return <Screen />;
  const today = dateAt(now, state.zone), date = selectedDate ?? today, plan = planFor(state, date), results = replay(state, now);
  const run = activeRun(state), last = run ?? state.runs.at(-1), result = last ? results[last.id] : null;
  const pending = state.items.filter(item => {
    const version = versionAt(item.versions, date), completion = done(state, item, date);
    if (!version || (item.deleted && date >= today)) return false;
    if ((version.kind ?? item.kind) === 'quit') return !version.archived || completion?.date === date;
    if ((version.kind ?? item.kind) !== 'task') return plan.entries.some(e => e.item === item.id) || completion?.date === date;
    if (completion) return completion.date === date;
    const due = dueAt(item, date);
    return !version.archived && (due ? due <= date : date <= today);
  }).sort((a, b) => Number((versionAt(b.versions, date)?.kind ?? b.kind) === 'task' && !!dueAt(b, date) && dueAt(b, date)! < date) - Number((versionAt(a.versions, date)?.kind ?? a.kind) === 'task' && !!dueAt(a, date) && dueAt(a, date)! < date) || a.created - b.created);
  const moveDay = (step: number) => { const next = addDays(date, step); setSelectedDate(next === today ? null : next); feedback('tap'); };
  const check = async (itemId: string) => {
    const item = state.items.find(i => i.id === itemId)!;
    const relapse = (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit' && !done(state, item, date);
    if (await act((s, at) => { toggleCompletion(s, itemId, at, date); })) feedback(relapse ? 'tap' : 'success');
  };
  if (!last || !result) return <Screen />;
  return <Screen>
    <Text accessibilityRole="header" accessibilityLabel={money(result.value)} onLayout={e => setStockWidth(e.nativeEvent.layout.width)} adjustsFontSizeToFit numberOfLines={1} style={[styles.title, { fontSize: Math.min(98, stockWidth / (money(result.value).length * .64)), letterSpacing: -2, fontVariant: ['tabular-nums'] }]}>{money(result.value)}</Text>
    <Divider />
    <Chart key={last.id} points={chartPoints(state, last, now, 7)} zone={last.zone} accessible={false} live />
    <Divider />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>{date === today ? <Heading>Today.</Heading> : <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={[styles.heading, { fontSize: 24 }]}>{date}</Text>}</View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(-1)}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(1)}><Icon name="Chevron" /></Pressable>
      </View>
    </View>
    {date !== today && <Button quiet onPress={() => setSelectedDate(null)}>Back to today</Button>}
    {pending.map(item => <ActionCard key={item.id} item={item} date={date} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => { void check(item.id); }} />)}
  </Screen>;
}
