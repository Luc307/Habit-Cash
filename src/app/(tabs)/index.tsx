import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { router, useIsFocused } from 'expo-router';
import { AccessibilityInfo, Platform, Pressable, Text, View, type ScrollView } from 'react-native';
import { Button, Copy, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { HomeStock, type CheckInCue } from '../../components/home-stock';
import { GlassSurface } from '../../components/glass-surface';
import { useHomeTick } from '../../components/home-tick';
import { useAppForeground, useReducedMotion } from '../../components/motion';
import { MissedHabitReturnDay, OpeningVisible } from '../../components/session-intro';
import { CelebrationVisible } from '../../components/opening-context';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { boundaryFor, activeRun, addDays, canEditCompletionDate, chartPoints, dateAt, done, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { homeDueBadge, homeItems } from '../../domain/home-items';
import { earnedGoals, GOALS } from '../../domain/goals';
import { compactStockHistory } from '../../domain/stock-transition';

export default function Home() {
  const { colors, styles } = useTheme();
  const { state, now, act } = useStore();
  const feedback = useFeedback();
  const focused = useIsFocused();
  const opening = useContext(OpeningVisible);
  const celebrating = useContext(CelebrationVisible);
  const returnDay = useContext(MissedHabitReturnDay);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [expiredReturnDay, setExpiredReturnDay] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [cue, setCue] = useState<CheckInCue | null>(null);
  const today = state ? dateAt(now, state.zone, boundaryFor(state)) : '';
  const date = selectedDate ?? today;
  const active = useAppForeground() && focused && !opening && !celebrating;
  const reduced = useReducedMotion();
  const tick = useHomeTick(active, date, reduced);
  const { hop } = tick;
  const canConfirm = useRef(false);
  useLayoutEffect(() => {
    canConfirm.current = active;
    return () => { canConfirm.current = false; };
  }, [active]);
  const scrollRef = useRef<ScrollView>(null);
  useLayoutEffect(() => {
    if (opening && focused) {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      const reset = requestAnimationFrame(() => setSelectedDate(null));
      return () => cancelAnimationFrame(reset);
    }
  }, [focused, opening]);
  const last = state ? activeRun(state) ?? state.runs.at(-1) : undefined;
  const results = useMemo(() => state ? replay(state, now) : null, [state, now]);
  const result = last ? results?.[last.id] : undefined;
  const nextGoal = useMemo(() => {
    if (!state || !results) return;
    const earned = earnedGoals(state, now, results);
    return GOALS.find(goal => !earned.includes(goal));
  }, [state, now, results]);
  const stockPoints = useMemo(() => state && last && result
    ? compactStockHistory(chartPoints(state, last, now, Infinity, result)) : [], [state, last, now, result]);
  useEffect(() => {
    if (!focused || opening || !returnDay || returnDay === expiredReturnDay || (selectedDate && selectedDate !== returnDay)) return;
    const timer = setTimeout(() => setExpiredReturnDay(returnDay), 5000);
    return () => clearTimeout(timer);
  }, [focused, opening, returnDay, expiredReturnDay, selectedDate]);
  const rows = state ? homeItems(state, now, date).map(item => ({
    item,
    badge: date === today ? homeDueBadge(state, item, today) : null,
  })) : [];
  const returnHabit = state && active && date === today && returnDay === today && expiredReturnDay !== today
    ? rows.find(({ item }) => (versionAt(item.versions, today)?.kind ?? item.kind) === 'habit' && !done(state, item, today))?.item.id
    : undefined;
  const greetedDay = useRef<string | null>(null);
  const greeting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!returnHabit || greetedDay.current === today) return;
    greeting.current = setTimeout(() => {
      greetedDay.current = today;
      void hop(returnHabit, true);
    }, 340);
    return () => clearTimeout(greeting.current);
  }, [hop, returnHabit, today]);
  if (!state || !last || !result) return <Screen />;
  const plan = planFor(state, date);
  const moveDay = (step: number) => { const next = addDays(date, step); setSelectedDate(next === today ? null : next); feedback('tap'); };
  const check = async (itemId: string) => {
    let undoing = false;
    let quit = false;
    let signature = false;
    let title = '';
    const saved = await act((s, at) => {
      const item = s.items.find(i => i.id === itemId);
      title = item?.title ?? '';
      undoing = !!item && !!done(s, item, date);
      quit = !!item && (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
      signature = !undoing && !quit && date === today && !s.completions.some(completion => {
        if (completion.date !== today || completion.quitOutcome) return false;
        const previous = s.items.find(candidate => candidate.id === completion.item);
        return (completion.kind ?? (previous && (versionAt(previous.versions, today)?.kind ?? previous.kind))) !== 'quit';
      });
      toggleCompletion(s, itemId, at, date);
    }, () => {
      if (!canConfirm.current) return;
      if (returnHabit) {
        greetedDay.current = today;
        clearTimeout(greeting.current);
      }
      setCue({ item: itemId, date, positive: !quit && !undoing, signature });
      feedback(quit && !undoing ? 'tap' : 'success');
      const text = quit ? (undoing ? 'Relapse undone.' : 'Relapse saved.') : (undoing ? 'Check-in undone.' : 'Check-in saved.');
      const message = title ? `${title}. ${text}` : text;
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
      else setAnnouncement(message);
    });
    return saved && !quit && !undoing;
  };
  return <Screen scrollRef={scrollRef} viewportRef={tick.viewport} tick={{ ...tick, active }} overlay={tick.overlay} onScrollOffsetChange={tick.cancel}
    hero={<HomeStock key={last.id} points={stockPoints} value={result.value} zone={last.zone} nextGoal={nextGoal}
      active={active} cue={cue?.date === date ? cue : null} tick={tick} onOpen={() => router.push('/stock')} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.heading, { flex: 1, marginTop: 0, fontSize: 25 }]}>{date === today ? 'Today' : date}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {([-1, 1] as const).map(step => <Pressable key={step} accessibilityRole="button" accessibilityLabel={step < 0 ? 'Previous day' : 'Next day'}
          style={({ pressed }) => ({
            width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22,
            opacity: pressed ? .78 : 1,
          })}
          onPress={() => moveDay(step)}>
          <GlassSurface interactive style={{ position: 'absolute', inset: 0 }} />
          <View style={{ transform: [{ rotate: step < 0 ? '180deg' : '0deg' }] }}><Icon name="Chevron" color={colors.secondary} size={18} /></View>
        </Pressable>)}
      </View>
    </View>
    {date !== today && <Button quiet style={{ alignSelf: 'flex-start', paddingHorizontal: 20 }} onPress={() => setSelectedDate(null)}>Back to today</Button>}
    {date < today && !canEditCompletionDate(date, today) && <Copy small>Only today and yesterday can be edited.</Copy>}
    {returnHabit && <View accessibilityLiveRegion="polite"><Copy>One habit is enough to get going again.</Copy></View>}
    <View style={{ gap: 5 }}>
      {Platform.OS !== 'ios' && <View accessibilityLiveRegion="polite" aria-live="polite" pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}><Text>{announcement}</Text></View>}
      {rows.map(({ item, badge }) =>
        <ActionCard key={item.id} flat item={item} date={date} dueBadge={badge} categoryId={plan.entries.find(e => e.item === item.id)?.category}
          checkRef={view => { if (view) tick.rows.current.set(item.id, view); else tick.rows.current.delete(item.id); }} onComplete={() => check(item.id)} />)}
      {!rows.length && <Copy>No objectives for this day.</Copy>}
    </View>
  </Screen>;
}
