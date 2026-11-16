import { earnedGoals, GOALS } from '../../domain/goals';
import { useContext, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { GlassSurface } from '../../components/glass-surface';
import { AccessibilityInfo, Platform, Pressable, Text, View, type ScrollView } from 'react-native';
import { Button, Copy, Divider, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { HomeStock } from '../../components/home-stock';
import { useReducedMotion } from '../../components/motion';
import { MissedHabitReturnDay } from '../../components/session-intro';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { boundaryFor, activeRun, addDays, canEditCompletionDate, chartPoints, dateAt, done, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { GoalHint, GoalJourney } from '../../components/goal-journey';
import { homeDueBadge, homeItems } from '../../domain/home-items';

export default function Home() {
  const { styles } = useTheme();
  const { state, now, act } = useStore();
  const feedback = useFeedback();
  const reducedMotion = useReducedMotion();
  const returnDay = useContext(MissedHabitReturnDay);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [journey, setJourney] = useState(false);
  const [suggestedId, setSuggestedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ itemId: string; date: string; text: string } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const listTop = useRef(0);
  const suggestionTop = useRef(0);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!state) return <Screen showAccount={false} />;
  const today = dateAt(now, state.zone, boundaryFor(state)), date = selectedDate ?? today, plan = planFor(state, date), results = replay(state, now);
  const run = activeRun(state), last = run ?? state.runs.at(-1), result = last ? results[last.id] : null;
  const rows = homeItems(state, now, date).map(item => ({
    item,
    badge: date === today ? homeDueBadge(state, item, today) : null,
  }));
  const suggestion = rows.find(({ item, badge }) => badge === 'Due today' && (versionAt(item.versions, today)?.kind ?? item.kind) === 'habit')?.item;
  const moveDay = (step: number) => { const next = addDays(date, step); setSelectedDate(next === today ? null : next); feedback('tap'); };
  const check = async (itemId: string) => {
    let undoing = false;
    let quit = false;
    if (await act((s, at) => {
      const item = s.items.find(i => i.id === itemId);
      undoing = !!item && !!done(s, item, date);
      quit = !!item && (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
      toggleCompletion(s, itemId, at, date);
    })) {
      feedback(quit && !undoing ? 'tap' : 'success');
      const text = quit ? (undoing ? 'Relapse undone.' : 'Relapse saved.') : (undoing ? 'Check-in undone.' : 'Check-in saved.');
      setNotice({ itemId, date, text });
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
    }
  };
  if (!last || !result) return <Screen showAccount={false} />;
  const stockPoints = chartPoints(state, last, now, 1.5);
  return <Screen showAccount={false} scrollRef={scrollRef}>
    <HomeStock key={last.id} points={stockPoints} value={result.value} zone={last.zone} nextGoal={GOALS[earnedGoals(state, now).length]?.value} onOpen={() => setJourney(true)} />
    <GoalHint state={state} now={now} value={result.value} />
    <Button quiet style={{ alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/share', params: { run: last.id } })}>Share chart</Button>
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
    {date === today && returnDay === today && suggestion && <Copy>Yesterday’s done. Do one habit today.</Copy>}
    {suggestion && <Button quiet label={`Pick one. Do the first minute. Go to ${suggestion.title}`} onPress={() => {
      setSuggestedId(suggestion.id);
      scrollRef.current?.scrollTo({ y: Math.max(0, listTop.current + suggestionTop.current - 12), animated: !reducedMotion });
    }}>Pick one. Do the first minute.</Button>}
    <View onLayout={event => { listTop.current = event.nativeEvent.layout.y; }} style={{ gap: 12 }}>
      {rows.map(({ item, badge }) => <View key={item.id} onLayout={item.id === suggestion?.id ? event => { suggestionTop.current = event.nativeEvent.layout.y; } : undefined}>
        <ActionCard item={item} date={date} dueBadge={badge} suggested={item.id === suggestion?.id && item.id === suggestedId} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => { void check(item.id); }} />
        <View accessibilityLiveRegion="polite">
          {notice?.itemId === item.id && notice.date === date && <Text style={styles.small}>{notice.text}</Text>}
        </View>
      </View>)}
    </View>
  </Screen>;
}
