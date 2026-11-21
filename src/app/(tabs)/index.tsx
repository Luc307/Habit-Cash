import { earnedGoals, GOALS } from '../../domain/goals';
import { useContext, useEffect, useState } from 'react';
import { router, useIsFocused } from 'expo-router';
import { GlassSurface } from '../../components/glass-surface';
import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';
import { Button, Copy, Divider, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { HomeStock } from '../../components/home-stock';
import { MissedHabitReturnDay, OpeningVisible } from '../../components/session-intro';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { boundaryFor, activeRun, addDays, canEditCompletionDate, chartPoints, dateAt, done, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { GoalHint, GoalJourney } from '../../components/goal-journey';
import { homeDueBadge, homeItems } from '../../domain/home-items';
import { goalCheckInsThisWeek, latestStockGain } from '../../domain/personal-stock-goal';

export default function Home() {
  const { styles } = useTheme();
  const { state, now, act } = useStore();
  const feedback = useFeedback();
  const focused = useIsFocused();
  const opening = useContext(OpeningVisible);
  const returnDay = useContext(MissedHabitReturnDay);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [journey, setJourney] = useState(false);
  const [expiredReturnDay, setExpiredReturnDay] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (!focused || opening || !returnDay || returnDay === expiredReturnDay || (selectedDate && selectedDate !== returnDay)) return;
    const timer = setTimeout(() => setExpiredReturnDay(returnDay), 5000);
    return () => clearTimeout(timer);
  }, [focused, opening, returnDay, expiredReturnDay, selectedDate]);
  if (!state) return <Screen showAccount={false} />;
  const today = dateAt(now, state.zone, boundaryFor(state)), date = selectedDate ?? today, plan = planFor(state, date), results = replay(state, now);
  const run = activeRun(state), last = run ?? state.runs.at(-1), result = last ? results[last.id] : null;
  const rows = homeItems(state, now, date).map(item => ({
    item,
    badge: date === today ? homeDueBadge(state, item, today) : null,
  }));
  const showReturnNotice = focused && !opening && date === today && returnDay === today && expiredReturnDay !== today
    && rows.some(({ item }) => (versionAt(item.versions, today)?.kind ?? item.kind) === 'habit' && !done(state, item, today));
  const moveDay = (step: number) => { const next = addDays(date, step); setSelectedDate(next === today ? null : next); feedback('tap'); };
  const check = async (itemId: string) => {
    let undoing = false;
    let quit = false;
    let title = '';
    if (await act((s, at) => {
      const item = s.items.find(i => i.id === itemId);
      title = item?.title ?? '';
      undoing = !!item && !!done(s, item, date);
      quit = !!item && (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
      toggleCompletion(s, itemId, at, date);
    })) {
      feedback(quit && !undoing ? 'tap' : 'success');
      const text = quit ? (undoing ? 'Relapse undone.' : 'Relapse saved.') : (undoing ? 'Check-in undone.' : 'Check-in saved.');
      const message = title ? `${title}. ${text}` : text;
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
      else setAnnouncement(message);
      return !quit && !undoing;
    }
    return false;
  };
  if (!last || !result) return <Screen showAccount={false} />;
  const stockPoints = chartPoints(state, last, now, 1.5);
  const goal = state.personalGoal;
  const weeklyCheckIns = goal?.habits.length ? goalCheckInsThisWeek(state, today) : undefined;
  return <Screen showAccount={false}>
    <View><HomeStock key={last.id} points={stockPoints} value={result.value} zone={last.zone}
      nextGoal={GOALS[earnedGoals(state, now).length]?.value}
      gain={latestStockGain(state, last.id, result.gains)} goalTitle={goal?.title} weeklyCheckIns={weeklyCheckIns}
      onOpen={() => setJourney(true)} onEditGoal={() => router.push('/personal-stock-goal')} /></View>
    <View><GoalHint state={state} now={now} value={result.value} /></View>
    <GoalJourney visible={journey} state={state} now={now} value={result.value} points={result.points} zero={false} zone={last.zone} onClose={() => setJourney(false)} />
    <Divider tight />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>{date === today ? <Heading>Today.</Heading> : <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={[styles.heading, { fontSize: 24 }]}>{date}</Text>}</View>
      <GlassSurface interactive style={{ flexDirection: 'row', borderRadius: 24, gap: 2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(-1)}><View style={{ width: 22, height: 22, transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(1)}><Icon name="Chevron" /></Pressable>
      </GlassSurface>
    </View>
    {date !== today && <Button quiet style={{ alignSelf: 'flex-start', marginLeft: 20, paddingHorizontal: 20 }} onPress={() => setSelectedDate(null)}>Back to today</Button>}
    {date < today && !canEditCompletionDate(date, today) && <Copy small>Only today and yesterday can be edited.</Copy>}
    {showReturnNotice && <View accessibilityLiveRegion="polite"><Copy>Yesterday’s done. Do one habit today.</Copy></View>}
    <View style={{ gap: 12 }}>
      {Platform.OS !== 'ios' && <View accessibilityLiveRegion="polite" aria-live="polite" pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}><Text>{announcement}</Text></View>}
      {rows.map(({ item, badge }) => <View key={item.id}>
        <ActionCard item={item} date={date} dueBadge={badge} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => check(item.id)} />
      </View>)}
    </View>
  </Screen>;
}
