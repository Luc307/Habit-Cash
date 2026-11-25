import { habitBoost } from '../domain/milestone-rewards';
import { readableColor } from './color';
import { router } from 'expo-router';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFeedback } from './feedback';
import { useStore } from '../data/store';
import { boundaryFor, canEditCompletionDate, dateAt, done, quitCleanDays, planFor, toggleCompletion, versionAt, type Item } from '../domain/model';
import { categoryStyle } from '../domain/categories';
import { Icon, useTheme } from './ui';
import { useReducedMotion } from './motion';

export function CategoryIcon({ categoryId }: { categoryId?: string }) {
  const { state } = useStore();
  const category = categoryStyle(state?.categories.find(c => c.id === categoryId));
  const color = category.color;
  return <View accessibilityLabel={category.name} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: `${color}25`, borderWidth: 1, borderColor: `${color}28`, boxShadow: 'inset 0 1px 4px #9AC7FF25', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 24, lineHeight: 32 }}>{category.icon}</Text></View>;
}

const web = Platform.OS === 'web';

function playWebMotion(view: View | Text | null, frames: Keyframe[], duration: number) {
  const node = view as unknown as HTMLElement | null;
  return node?.animate?.(frames, { duration });
}

function ObjectiveCheck({ checked, ink, paper }: { checked: boolean; ink: string; paper: string }) {
  const reduced = useReducedMotion();
  const target = checked ? 1 : 0;
  const [progress] = useState(() => new Animated.Value(target));
  const previousTarget = useRef(target);
  const fill = useRef<View>(null);
  const mark = useRef<View>(null);
  const running = useRef<(Animation | undefined)[]>([]);

  useLayoutEffect(() => () => {
    running.current.forEach(animation => animation?.cancel());
  }, []);

  useLayoutEffect(() => {
    const changed = previousTarget.current !== target;
    previousTarget.current = target;
    if (web) {
      const fillNode = fill.current as unknown as HTMLElement | null;
      const markNode = mark.current as unknown as HTMLElement | null;
      // Sample an interrupted transition before replacing it.
      const active = running.current.some(animation => animation?.playState === 'running');
      const opacity = active && fillNode ? getComputedStyle(fillNode).opacity : String(1 - target);
      const transform = active && markNode ? getComputedStyle(markNode).transform : checked ? 'scale(.64)' : 'scale(1)';
      running.current.forEach(animation => animation?.cancel());
      if (!changed || reduced) return;
      const ease = 'cubic-bezier(.22,.7,.28,1)';
      running.current = [
        playWebMotion(fill.current, [{ opacity, easing: ease }, { opacity: target }], 210),
        playWebMotion(mark.current, checked
          ? [{ transform, easing: ease }, { transform: 'scale(1.07)', offset: .7, easing: 'ease-in-out' }, { transform: 'scale(1)' }]
          : [{ transform, easing: ease }, { transform: 'scale(.64)' }], checked ? 295 : 210),
      ];
      return;
    }
    if (reduced) {
      progress.setValue(target);
      return;
    }
    if (!changed) return;
    const animation = Animated.spring(progress, {
      toValue: target, stiffness: 300, damping: 21, mass: .7,
      useNativeDriver: true, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [checked, progress, reduced, target]);

  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [.64, 1], extrapolateLeft: 'clamp' });

  return <View pointerEvents="none" style={[checkStyles.frame, { borderColor: ink }]}>
    <Animated.View ref={fill} style={[checkStyles.fill, { backgroundColor: ink, opacity: web ? target : opacity }]}>
      <Animated.View ref={mark} style={{ transform: [{ scale: web ? (checked ? 1 : .64) : scale }] }}><Icon name="Check" color={paper} /></Animated.View>
    </Animated.View>
  </View>;
}

const checkStyles = StyleSheet.create({
  frame: { width: 26, height: 28, borderWidth: 1.5, borderRadius: 4, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

export function ActionCard({ item, categoryId, date, onComplete, dueBadge, flat = false, checkRef }: { item: Item; categoryId?: string; date?: string; onComplete?: () => Promise<boolean>; dueBadge?: 'Overdue' | null; flat?: boolean; checkRef?: (view: View | null) => void }) {
  const { state, now, busy, act } = useStore();
  const { colors, styles, isDark } = useTheme();
  const feedback = useFeedback();
  const reduced = useReducedMotion();
  const [reward] = useState(() => new Animated.Value(0));
  const attempt = useRef(0);
  const card = useRef<View>(null);
  const accent = useRef<View>(null);
  const amountLabel = useRef<Text>(null);
  const webReward = useRef<(Animation | undefined)[]>([]);
  const today = state ? dateAt(now, state.zone, boundaryFor(state)) : '';
  const selectedDate = date ?? today;
  const rewardMotion = useMemo(() => ({
    lift: reward.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }),
    cardScale: reward.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] }),
    rewardScale: reward.interpolate({ inputRange: [0, 1], outputRange: [1, 1.13] }),
  }), [reward]);

  useLayoutEffect(() => () => {
    attempt.current++;
    webReward.current.forEach(animation => animation?.cancel());
    reward.stopAnimation();
    reward.setValue(0);
  }, [item.id, selectedDate, reduced, reward]);

  if (!state) return null;
  const version = versionAt(item.versions, selectedDate) ?? item.versions.at(-1)!;
  const kind = version.kind ?? item.kind;
  const ink = readableColor(colors.accent, colors.surface);
  const completion = done(state, item, selectedDate);
  const checked = !!completion;
  const relapse = kind === 'quit';
  const cleanDays = relapse ? quitCleanDays(state, item, selectedDate) : 0;
  const run = state.runs.find(run => run.id === completion?.run) ?? state.runs.find(run => run.ended === null);
  const bonus = kind === 'habit' && run ? habitBoost(state.milestoneRewards, run.id, completion?.at ?? now) : 0;
  const amount = relapse ? version.penalty ?? 5 : version.reward ?? 5;
  const locked = !canEditCompletionDate(completion?.date ?? selectedDate, today) || !canEditCompletionDate(selectedDate, today) || (!checked && (version.archived || (kind === 'habit' && !planFor(state, selectedDate).entries.some(e => e.item === item.id))));
  const disabled = busy || locked;
  const toggle = async () => {
    const current = ++attempt.current;
    webReward.current.forEach(animation => animation?.cancel());
    reward.stopAnimation();
    reward.setValue(0);
    let earned = false;
    if (onComplete) earned = await onComplete();
    else if (await act((s, at) => { toggleCompletion(s, item.id, at, date); })) {
      feedback(relapse && !checked ? 'tap' : 'success');
      earned = !checked && !relapse;
    }
    if (!earned || reduced || attempt.current !== current) return;
    if (web) {
      const duration = flat ? 940 : 600;
      const peak = 180 / duration;
      const ease = 'cubic-bezier(.37,0,.63,1)';
      const move = (view: View | Text | null, transform: string) => playWebMotion(view, [
        { transform: 'translateY(0px) scale(1)', easing: ease },
        { transform, offset: peak, easing: ease },
        { transform: 'translateY(0px) scale(1)' },
      ], duration);
      webReward.current = [
        flat ? undefined : move(card.current, 'translateY(-3px) scale(1.015)'),
        move(amountLabel.current, 'translateY(-2px) scale(1.13)'),
        playWebMotion(accent.current, [{ opacity: 0, easing: ease }, { opacity: 1, offset: peak, easing: ease }, { opacity: 0 }], duration),
      ];
      return;
    }
    const animation = { useNativeDriver: true, isInteraction: false, easing: Easing.inOut(Easing.sin) };
    Animated.sequence([
      Animated.timing(reward, { ...animation, toValue: 1, duration: 180 }),
      Animated.timing(reward, { ...animation, toValue: 0, duration: flat ? 760 : 420 }),
    ]).start();
  };

  return <Animated.View ref={card} style={[
    flat ? { paddingVertical: 10, minHeight: 70, borderBottomWidth: 1, borderBottomColor: colors.divider } : [styles.tile, { padding: 12, minHeight: 76 }],
    { flexDirection: 'row', alignItems: 'center', gap: flat ? 3 : 10 },
    !flat && !web && !reduced && !relapse && { transform: [{ translateY: rewardMotion.lift }, { scale: rewardMotion.cardScale }] },
  ]}>
    {!reduced && !relapse && <Animated.View ref={accent} pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, {
      borderRadius: flat ? 9 : 16, borderWidth: flat ? 0 : 2, borderColor: colors.goal,
      backgroundColor: flat ? isDark ? '#673A35' : '#FFE2D6' : `${colors.goalGlow}38`, opacity: web ? 0 : reward,
    }]} />}
    {!flat && <CategoryIcon categoryId={categoryId ?? version.category} />}
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.title}`} accessibilityHint={dueBadge ?? undefined} accessibilityState={{ disabled: selectedDate !== today }} disabled={selectedDate !== today} onPress={() => { feedback('tap'); router.push({ pathname: '/editor', params: { id: item.id } }); }} style={({ pressed }) => ({
      flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: flat ? 0 : 8, paddingVertical: 4, borderRadius: 10,
      backgroundColor: 'transparent',
      flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? .65 : 1,
    })}>
      <View style={{ flex: 1, minWidth: 0, flexDirection: flat ? 'column' : 'row', alignItems: flat ? 'stretch' : 'center', gap: flat ? 1 : 12 }}>
        <View style={{ flexShrink: 1, minWidth: 0, gap: flat ? 1 : 4 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{item.title}</Text>
          <Text style={styles.small}>{kind === 'quit' ? `Quit · ${cleanDays} clean days · +${version.reward ?? 5}% after ${version.quitDays ?? 7} clean days` : kind === 'habit' ? 'Habit' : 'Task'}
            {flat && dueBadge && <Text style={{ color: colors.highlight, fontWeight: '700' }}>{'  ·  '}{dueBadge}</Text>}
          </Text>
        </View>
        {!flat && dueBadge && <Text style={[styles.small, { maxWidth: '60%', flexShrink: 0, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', color: colors.background, backgroundColor: colors.highlight, fontWeight: '700' }]}>{dueBadge}</Text>}
      </View>
    <Animated.Text ref={amountLabel} accessibilityLabel={`${relapse ? 'Relapse penalty' : 'Reward'}: ${amount + bonus} percent`} style={[{ color: relapse ? colors.danger : flat ? colors.secondary : ink, fontSize: flat ? 14 : 16, fontWeight: '600', fontVariant: ['tabular-nums'], flexShrink: 0 }, !web && !reduced && !relapse && { transform: [{ translateY: rewardMotion.lift }, { scale: rewardMotion.rewardScale }] }]}>{relapse ? '−' : '+'}{Number((amount + bonus).toFixed(2))}%</Animated.Text>
    </Pressable>
    <Pressable ref={checkRef} collapsable={checkRef ? false : undefined} accessibilityRole="checkbox" accessibilityLabel={`${relapse ? checked ? 'Undo relapse for' : 'Record relapse for' : checked ? 'Undo completion of' : 'Complete'} ${item.title}`} aria-checked={checked} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={toggle} style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: locked ? .45 : pressed ? .82 : 1 })}>
      <ObjectiveCheck key={selectedDate} checked={checked} ink={ink} paper={colors.background} />
    </Pressable>
  </Animated.View>;
}
