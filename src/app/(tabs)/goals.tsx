import { router } from 'expo-router';
import { useId, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GoalTargetProgress } from '../../components/goal-target-progress';
import { Copy, CreateButton, Icon, Screen, useTheme } from '../../components/ui';
import { useStore } from '../../data/store';
import { boundaryFor, dateAt } from '../../domain/model';
import { personalGoals, personalGoalWeek, primaryPersonalGoal } from '../../domain/personal-stock-goal';

const addGoal = () => router.push('/personal-stock-goal');
const openGoal = (id: string) => router.push({ pathname: '/personal-goal-detail', params: { id } });

export default function Goals() {
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  if (!state) return <Screen title="Goals" />;

  const goals = personalGoals(state);
  const primary = primaryPersonalGoal(state, goals);
  const today = dateAt(now, state.zone, boundaryFor(state));
  const ordered = primary ? [primary, ...goals.filter(goal => goal.id !== primary.id)] : [];

  return <Screen title="Goals" workspaceSpacing={primary ? 24 : 38}>
    {!primary && <View style={layout.empty}>
      <Icon name="Goals" size={84} color={colors.accent} />
      <Text accessibilityRole="header" style={[styles.title, layout.emptyTitle]}>No goals yet</Text>
      <Text style={[styles.text, layout.emptyCopy, { color: colors.secondary }]}>
        Set a goal and link habits that move you toward it.
      </Text>
    </View>}
    {primary && <View style={layout.list}>
      {ordered.map(goal => {
        const isPrimary = goal.id === primary.id;
        const checkIns = goal.progress ? 0 : personalGoalWeek(state, goal.habits, today).checkIns;
        return <Pressable key={goal.id} accessibilityRole="button"
          onPress={() => openGoal(goal.id)}
          style={({ pressed }) => [layout.goal, isPrimary ? [layout.primary, { backgroundColor: colors.selected }]
            : { borderBottomColor: colors.divider, borderBottomWidth: StyleSheet.hairlineWidth }, { opacity: pressed ? .7 : 1 }]}>
          <View style={layout.goalContent}>
            <Text style={isPrimary ? styles.subheading : styles.buttonText}>{goal.title}</Text>
            {isPrimary && <Text style={[styles.small, { color: colors.accent }]}>Primary goal</Text>}
            {goal.progress ? <GoalTargetProgress amount={goal.progress} />
              : <Copy small>{checkIns} {checkIns === 1 ? 'check-in' : 'check-ins'} this week</Copy>}
            {goal.notes && <NotesPreview text={goal.notes} surface={isPrimary ? colors.selected : colors.background} />}
          </View>
          <Icon name="Chevron" size={20} color={isPrimary ? colors.accent : colors.secondary} />
        </Pressable>
      })}
    </View>}
    <CreateButton onPress={addGoal} />
  </Screen>;
}

const previewLineHeight = 20;

function NotesPreview({ text, surface }: { text: string; surface: string }) {
  const { styles } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const gradient = useId();
  const lineHeight = previewLineHeight * fontScale;
  return <View style={layout.notes} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
    <Text numberOfLines={4} style={[styles.small, layout.notesText]}>{text}</Text>
    {height > lineHeight * 3.5 && <View pointerEvents="none" aria-hidden style={[layout.notesFade, { height: lineHeight }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={surface} stopOpacity={0} />
            <Stop offset="0.55" stopColor={surface} stopOpacity={0.8} />
            <Stop offset="1" stopColor={surface} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
      </Svg>
    </View>}
  </View>;
}

const layout = StyleSheet.create({
  empty: { alignItems: 'center', gap: 12, paddingTop: 12 },
  emptyTitle: { textAlign: 'center', fontSize: 38, letterSpacing: -1 },
  emptyCopy: { textAlign: 'center', maxWidth: 290 },
  list: { gap: 4 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingVertical: 14, paddingHorizontal: 16 },
  primary: { borderRadius: 16, paddingVertical: 18, marginBottom: 4 },
  goalContent: { flex: 1, minWidth: 0, gap: 5 },
  notes: { marginTop: 4, position: 'relative' },
  notesText: { lineHeight: previewLineHeight, includeFontPadding: false },
  notesFade: { position: 'absolute', bottom: 0, left: 0, right: 0 },
});
