import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { router, useIsFocused } from 'expo-router';
import { GlassSurface } from '../../components/glass-surface';
import { AccessibilityInfo, Platform, Pressable, Text, View } from 'react-native';
import { Button, Copy, Icon, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { HomeStock, type CheckInCue } from '../../components/home-stock';
import { useHomeTick } from '../../components/home-tick';
import { useAppForeground } from '../../components/tick';
import { useReducedMotion } from '../../components/motion';
import { MissedHabitReturnDay, OpeningVisible } from '../../components/session-intro';
import { CelebrationVisible } from '../../components/opening-context';
import { useFeedback } from '../../components/feedback';
import { useStore } from '../../data/store';
import { boundaryFor, activeRun, addDays, canEditCompletionDate, chartPoints, dateAt, done, planFor, replay, toggleCompletion, versionAt } from '../../domain/model';
import { homeDueBadge, homeItems } from '../../domain/home-items';
import { latestStockGain } from '../../domain/personal-stock-goal';
import { compactStockHistory } from '../../domain/stock-transition';

export default function Home() {
  const { styles } = useTheme();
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
  const canConfirm = useRef(false);
  useLayoutEffect(() => {
    canConfirm.current = active;
    return () => { canConfirm.current = false; };
  }, [active]);
  const reduced = useReducedMotion();
  const companion = useHomeTick(active && !reduced, date);
  const last = state ? activeRun(state) ?? state.runs.at(-1) : undefined;
  const result = useMemo(() => state && last ? replay(state, now)[last.id] : null, [state, last, now]);
  const stockPoints = useMemo(() => state && last && result
    ? compactStockHistory(chartPoints(state, last, now, Infinity, result)) : [], [state, last, now, result]);
  useEffect(() => {
    if (!focused || opening || !returnDay || returnDay === expiredReturnDay || (selectedDate && selectedDate !== returnDay)) return;
    const timer = setTimeout(() => setExpiredReturnDay(returnDay), 5000);
    return () => clearTimeout(timer);
  }, [focused, opening, returnDay, expiredReturnDay, selectedDate]);
  if (!state) return <Screen title="Home" />;
  const plan = planFor(state, date);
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
    const saved = await act((s, at) => {
      const item = s.items.find(i => i.id === itemId);
      title = item?.title ?? '';
      undoing = !!item && !!done(s, item, date);
      quit = !!item && (versionAt(item.versions, date)?.kind ?? item.kind) === 'quit';
      toggleCompletion(s, itemId, at, date);
    }, () => {
      if (!canConfirm.current) return;
      setCue({ item: itemId, date, positive: !quit && !undoing });
      feedback(quit && !undoing ? 'tap' : 'success');
      const text = quit ? (undoing ? 'Relapse undone.' : 'Relapse saved.') : (undoing ? 'Check-in undone.' : 'Check-in saved.');
      const message = title ? `${title}. ${text}` : text;
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
      else setAnnouncement(message);
    });
    return saved && !quit && !undoing;
  };
  if (!last || !result) return <Screen title="Home" />;
  return <Screen title="Home" viewportRef={companion.viewport} perchRef={companion.perch} tickHidden={companion.hidden}
    tickPose={showReturnNotice && companion.pose === 'curious' ? 'steady' : companion.pose}
    overlay={companion.overlay} onScroll={companion.cancel}
    hero={<HomeStock key={last.id} points={stockPoints} value={result.value} zone={last.zone} gain={latestStockGain(state, last.id, result.gains)}
      active={active} cue={cue?.date === date ? cue : null} companion={companion} onOpen={() => router.push('/stock')} />}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.heading, { flex: 1, marginTop: 0, fontSize: 23 }]}>{date === today ? 'Today' : date}</Text>
      <GlassSurface interactive style={{ flexDirection: 'row', borderRadius: 24, gap: 2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(-1)}><View style={{ width: 22, height: 22, transform: [{ rotate: '180deg' }] }}><Icon name="Chevron" /></View></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" style={({ pressed }) => ({ zIndex: 1, width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })} onPress={() => moveDay(1)}><Icon name="Chevron" /></Pressable>
      </GlassSurface>
    </View>
    {date !== today && <Button quiet style={{ alignSelf: 'flex-start', paddingHorizontal: 20 }} onPress={() => setSelectedDate(null)}>Back to today</Button>}
    {date < today && !canEditCompletionDate(date, today) && <Copy small>Only today and yesterday can be edited.</Copy>}
    {showReturnNotice && <View accessibilityLiveRegion="polite"><Copy>Yesterday’s done. Do one habit today.</Copy></View>}
    <View>
      {Platform.OS !== 'ios' && <View accessibilityLiveRegion="polite" aria-live="polite" pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 }}><Text>{announcement}</Text></View>}
      {rows.map(({ item, badge }) => <View key={item.id} collapsable={false} ref={view => {
        if (view) companion.rows.current.set(item.id, view);
        else companion.rows.current.delete(item.id);
      }}>
        <ActionCard flat item={item} date={date} dueBadge={badge} categoryId={plan.entries.find(e => e.item === item.id)?.category} onComplete={() => check(item.id)} />
      </View>)}
      {!rows.length && <Copy>No objectives for this day.</Copy>}
    </View>
  </Screen>;
}
