import { habitBoost } from '../domain/milestone-rewards';
import { readableColor } from './color';
import { router } from 'expo-router';
import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

function ObjectiveCheck({ checked, ink, paper }: { checked: boolean; ink: string; paper: string }) {
  const reduced = useReducedMotion();
  const target = checked ? 1 : 0;
  const [progress] = useState(() => new Animated.Value(target));
  const previousTarget = useRef(target);

  useLayoutEffect(() => {
    const changed = previousTarget.current !== target;
    previousTarget.current = target;
    if (reduced) {
      progress.setValue(target);
      return;
    }
    if (!changed) return;
    const animation = Animated.spring(progress, {
      toValue: target, stiffness: 330, damping: 19, mass: .65,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced, target]);

  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const scale = progress.interpolate({ inputRange: [0, .68, 1], outputRange: [.78, .94, 1] });

  return <View pointerEvents="none" style={[checkStyles.frame, { borderColor: ink }]}>
    <Animated.View style={[checkStyles.fill, { backgroundColor: ink, opacity }]}>
      <Animated.View style={{ transform: [{ scale }] }}><Icon name="Check" color={paper} /></Animated.View>
    </Animated.View>
  </View>;
}

const checkStyles = StyleSheet.create({
  frame: { width: 26, height: 28, borderWidth: 1.5, borderRadius: 4, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

export function ActionCard({ item, categoryId, date, onComplete, dueBadge }: { item: Item; categoryId?: string; date?: string; onComplete?: () => void; dueBadge?: 'Overdue' | null }) {
  const { state, now, busy, act } = useStore();
  const { colors, styles, isDark } = useTheme();
  const feedback = useFeedback();
  if (!state) return null;
  const today = dateAt(now, state.zone, boundaryFor(state)), selectedDate = date ?? today, version = versionAt(item.versions, selectedDate) ?? item.versions.at(-1)!;
  const kind = version.kind ?? item.kind;
  const ink = readableColor(colors.accent, colors.surface);
  const checked = !!done(state, item, selectedDate);
  const relapse = kind === 'quit';
  const cleanDays = relapse ? quitCleanDays(state, item, selectedDate) : 0;
  const completion = done(state, item, selectedDate);
  const run = state.runs.find(run => run.id === completion?.run) ?? state.runs.find(run => run.ended === null);
  const bonus = kind === 'habit' && run ? habitBoost(state.milestoneRewards, run.id, completion?.at ?? now) : 0;
  const amount = relapse ? version.penalty ?? 5 : version.reward ?? 5;
  const disabled = busy || !canEditCompletionDate(completion?.date ?? selectedDate, today) || !canEditCompletionDate(selectedDate, today) || (!checked && (version.archived || (kind === 'habit' && !planFor(state, selectedDate).entries.some(e => e.item === item.id))));
  return <View style={[styles.tile, { padding: 12, minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
    <CategoryIcon categoryId={categoryId ?? version.category} />
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.title}`} accessibilityHint={dueBadge ?? undefined} accessibilityState={{ disabled: selectedDate !== today }} disabled={selectedDate !== today} onPress={() => { feedback('tap'); router.push({ pathname: '/editor', params: { id: item.id } }); }} style={({ pressed }) => ({
      flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10,
      backgroundColor: isDark ? 'rgba(136,172,255,0.04)' : 'rgba(24,39,65,0.025)',
      flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? .65 : 1,
    })}>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flexShrink: 1, minWidth: 0, gap: 4 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{item.title}</Text>
          <Text style={styles.small}>{kind === 'quit' ? `Quit · ${cleanDays} clean days · +${version.reward ?? 5}% after ${version.quitDays ?? 7} clean days` : kind === 'habit' ? 'Habit' : 'Task'}</Text>
        </View>
        {dueBadge && <Text style={[styles.small, { maxWidth: '60%', flexShrink: 0, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', color: colors.background, backgroundColor: colors.highlight, fontWeight: '700' }]}>{dueBadge}</Text>}
      </View>
    <Text accessibilityLabel={`${relapse ? 'Relapse penalty' : 'Reward'}: ${amount + bonus} percent`} style={{ color: relapse ? colors.danger : ink, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], flexShrink: 0 }}>{relapse ? '−' : '+'}{Number((amount + bonus).toFixed(2))}%</Text>
    </Pressable>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`${relapse ? checked ? 'Undo relapse for' : 'Record relapse for' : checked ? 'Undo completion of' : 'Complete'} ${item.title}`} aria-checked={checked} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={onComplete ?? (async () => { if (await act((s, at) => { toggleCompletion(s, item.id, at, date); })) feedback(relapse && !checked ? 'tap' : 'success'); })} style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? .45 : pressed ? .65 : 1 })}>
      <ObjectiveCheck key={selectedDate} checked={checked} ink={ink} paper={colors.background} />
    </Pressable>
  </View>;
}
