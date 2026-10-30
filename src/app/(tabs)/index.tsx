import { earnedGoals, GOALS } from '../../domain/goals';
import { useState } from 'react';
import { GlassSurface } from '../../components/glass-surface';
import { Pressable, Text, View } from 'react-native';
import { Button, Divider, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { HomeStock } from '../../components/home-stock';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { activeRun, addDays, chartPoints, dateAt, done, dueAt, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { GoalHint, GoalJourney } from '../../components/goal-journey';
import { habitBoost } from '../../domain/milestone-rewards';

export default function Home() {
  const { styles } = useTheme();
  const { state, now, act } = useStore();
  const feedback = useFeedback();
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
  }).sort((a, b) => {
    const av = versionAt(a.versions, date)!, bv = versionAt(b.versions, date)!;
    const ak = av.kind ?? a.kind, bk = bv.kind ?? b.kind;
    const priority = { task: 0, habit: 1, quit: 2 };
    const percent = (item: typeof a, version: typeof av, kind: typeof ak) => {
      if (kind === 'quit') return version.penalty ?? 5;
      const completion = done(state, item, date);
      return (version.reward ?? 5) + (kind === 'habit' && last ? habitBoost(state.milestoneRewards, last.id, completion?.at ?? now) : 0);
    };
    return priority[ak] - priority[bk] || percent(b, bv, bk) - percent(a, av, ak) || a.created - b.created;
  });
  const moveDay = (step: number) => { const next = addDays(date, step); setSelectedDate(next === today ? null : next); feedback('tap'); };
  const check = async (itemId: string) => {
    const item = state.items.find(i => i.id === itemId)!;
    const relapse = (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit' && !done(state, item, date);
    if (await act((s, at) => { toggleCompletion(s, itemId, at, date); })) feedback(relapse ? 'tap' : 'success');
  };
  if (!last || !result) return <Screen />;
  const stockPoints = chartPoints(state, last, now, 1.5);
  return <Screen>
    <HomeStock key={last.id} points={stockPoints} value={result.value} zone={last.zone} nextGoal={GOALS[earnedGoals(state, now).length]?.value} onOpen={() => setJourney(true)} />
    <GoalHint state={state} now={now} value={result.value} />
    <GoalJourney visible={journey} state={state} now={now} value={result.value} points={result.points} zero={false} zone={last.zone} onClose={() => setJourney(false)} />
    <Divider tight />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>{date === today ? <Heading>Today.</Heading> : <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={[styles.heading, { fontSize: 24 }]}>{date}</Text>}</View>
      <GlassSurface interactive style={{ flexDirection: 'row', borderRadius: 24, gap: 2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(-1)}><View style={{ width: 22, height: 22, transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(1)}><Icon name="Chevron" /></Pressable>
      </GlassSurface>
    </View>
    {date !== today && <Button quiet onPress={() => setSelectedDate(null)}>Back to today</Button>}
    <View style={{ gap: 12 }}>{pending.map(item => <ActionCard key={item.id} item={item} date={date} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => { void check(item.id); }} />)}</View>
  </Screen>;
}
