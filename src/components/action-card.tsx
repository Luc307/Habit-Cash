import { habitBoost } from '../domain/milestone-rewards';
import { readableColor } from './color';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useFeedback } from './feedback';
import { useStore } from '../data/store';
import { dateAt, done, quitCleanDays, planFor, toggleCompletion, versionAt, type Item } from '../domain/model';
import { categoryStyle } from '../domain/categories';
import { Icon, useTheme } from './ui';

export function CategoryIcon({ categoryId, tint }: { categoryId: string; tint?: string }) {
  const { state } = useStore();
  const { colors } = useTheme();
  const category = categoryStyle(state?.categories.find(c => c.id === categoryId));
  const icon = { strength: 'Biceps', intelligence: 'Lamp', focus: 'Book', discipline: 'Shield' }[category.id];
  const color = tint ?? state?.preferences.categoryColors?.[category.id] ?? colors.accent;
  return <View accessibilityLabel={category.name} style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: `${color}25`, borderWidth: 1, borderColor: `${color}28`, boxShadow: 'inset 0 1px 4px #9AC7FF25', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={25} color={color} /></View>;
}

export function ActionCard({ item, categoryId, date, onComplete }: { item: Item; categoryId?: string; date?: string; onComplete?: () => void }) {
  const { state, now, busy, act } = useStore();
  const { colors, styles } = useTheme();
  const feedback = useFeedback();
  if (!state) return null;
  const today = dateAt(now, state.zone), selectedDate = date ?? today, version = versionAt(item.versions, selectedDate) ?? item.versions.at(-1)!;
  const kind = version.kind ?? item.kind, readOnly = selectedDate > today;
  const category = categoryStyle(state.categories.find(c => c.id === (categoryId ?? version.category)));
  const tint = readableColor(version.color ?? state.preferences.categoryColors?.[category.id] ?? colors.accent, colors.surface);
  const checked = !!done(state, item, selectedDate);
  const relapse = kind === 'quit';
  const cleanDays = relapse ? quitCleanDays(state, item, selectedDate) : 0;
  const completion = done(state, item, selectedDate);
  const run = state.runs.find(run => run.id === completion?.run) ?? state.runs.find(run => run.ended === null);
  const bonus = kind === 'habit' && run ? habitBoost(state.milestoneRewards, run.id, completion?.at ?? now) : 0;
  const amount = relapse ? version.penalty ?? 5 : version.reward ?? 5;
  const disabled = busy || readOnly || (!checked && (version.archived || (kind === 'habit' && !planFor(state, selectedDate).entries.some(e => e.item === item.id))));
  return <View style={[styles.tile, { padding: 12, minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 10, borderColor: colors.divider, opacity: 1 }]}>
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 16, backgroundColor: `${tint}05` }} />
    <CategoryIcon categoryId={categoryId ?? version.category} tint={tint} />
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.title}`} accessibilityState={{ disabled: selectedDate !== today }} disabled={selectedDate !== today} onPress={() => { feedback('tap'); router.push({ pathname: '/editor', params: { id: item.id } }); }} style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', gap: 4, opacity: pressed ? .65 : 1 })}>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>{item.title}</Text>
      <Text style={styles.small}>{kind === 'quit' ? `Quit · ${cleanDays} clean days · +${version.reward ?? 5}% after ${version.quitDays ?? 7} clean days` : kind === 'habit' ? 'Habit' : 'Task'}</Text>
    </Pressable>
    <Text accessibilityLabel={`${relapse ? 'Relapse penalty' : 'Base reward'}: ${amount} percent${bonus ? ` plus ${bonus} percentage point boost` : ''}`} style={{ color: relapse ? colors.danger : tint, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], marginRight: 2 }}>{relapse ? '−' : '+'}{amount}%{bonus > 0 && <Text style={{ color: colors.mint }}>{` +${bonus}%`}</Text>}</Text>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`${relapse ? checked ? 'Undo relapse for' : 'Record relapse for' : checked ? 'Undo completion of' : 'Complete'} ${item.title}`} aria-checked={checked} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={onComplete ?? (async () => { if (await act((s, at) => { toggleCompletion(s, item.id, at, date); })) feedback(relapse && !checked ? 'tap' : 'success'); })} style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? .45 : pressed ? .65 : 1 })}>
      <View style={{ width: 26, height: 28, borderWidth: 1.5, borderColor: checked ? '#4F9CFF' : '#91A8C5', borderRadius: 4, backgroundColor: checked ? '#1376FF' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{checked && <Icon name="Check" color="#FFFFFF" />}</View>
    </Pressable>
  </View>;
}
