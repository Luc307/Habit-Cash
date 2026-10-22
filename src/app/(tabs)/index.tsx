import { useState } from 'react';
import { GlassSurface } from '../../components/glass-surface';
import { Pressable, Text, View } from 'react-native';
import { Button, Divider, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { Chart } from '../../components/charts';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { activeRun, addDays, chartPoints, dateAt, done, dueAt, money, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { GoalHint, GoalJourney } from '../../components/goal-journey';

export default function Home() {
  const { colors, styles } = useTheme();
  const { state, now, act } = useStore();
  const feedback = useFeedback();
  const [stockWidth, setStockWidth] = useState(320);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [journey, setJourney] = useState(false);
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
  const stockPoints = chartPoints(state, last, now, 7);
  return <Screen>
    <Pressable accessibilityRole="button" accessibilityLabel="Open stock goals and chart" onPress={() => setJourney(true)} style={{ gap: 10 }}>
    <Text accessibilityRole="header" accessibilityLabel={money(result.value)} onLayout={e => setStockWidth(e.nativeEvent.layout.width)} adjustsFontSizeToFit numberOfLines={1} style={[styles.title, { fontWeight: '700', fontSize: Math.min(66, stockWidth / (money(result.value).length * .64)), marginRight: 0, letterSpacing: -2, fontVariant: ['tabular-nums'] }]}>{money(result.value).replace('$ ', '$')}</Text>
    <Divider />
    <Chart accent={colors.accent} key={last.id} points={stockPoints} zone={last.zone} accessible={false} live selectable={false} />
    <GoalHint state={state} now={now} value={result.value} />
    </Pressable>
    <GoalJourney visible={journey} state={state} now={now} value={result.value} points={result.points} zero={false} zone={last.zone} onClose={() => setJourney(false)} />
    <Divider tight />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>{date === today ? <Heading>Today.</Heading> : <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={[styles.heading, { fontSize: 24 }]}>{date}</Text>}</View>
      <GlassSurface interactive style={{ flexDirection: 'row', borderRadius: 24, gap: 2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(-1)}><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(1)}><Icon name="Chevron" /></Pressable>
      </GlassSurface>
    </View>
    {date !== today && <Button quiet onPress={() => setSelectedDate(null)}>Back to today</Button>}
    <View style={{ gap: 12 }}>{pending.map(item => <ActionCard key={item.id} item={item} date={date} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => { void check(item.id); }} />)}</View>
  </Screen>;
}
