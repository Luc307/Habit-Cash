import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

  return <Screen title="Goals" workspaceSpacing={primary ? 30 : 38}>
    {!primary && <View style={layout.empty}>
      <Icon name="Goals" size={84} color={colors.accent} />
      <Text accessibilityRole="header" style={[styles.title, layout.emptyTitle]}>No goals yet</Text>
      <Text style={[styles.text, layout.emptyCopy, { color: colors.secondary }]}>
        Set a goal and link habits that move you toward it.
      </Text>
    </View>}
    {ordered.map((goal, index) => {
      const isPrimary = index === 0;
      const tag = isPrimary ? 'Primary Goal' : 'Secondary Goal';
      const checkIns = goal.progress ? 0 : personalGoalWeek(state, goal.habits, today).checkIns;
      return <View key={goal.id} style={[layout.goal, { borderBottomColor: colors.divider },
        !isPrimary && layout.secondary]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${tag.toLowerCase()}: ${goal.title}`}
          onPress={() => openGoal(goal.id)}
          style={({ pressed }) => [layout.titleArea, { opacity: pressed ? .65 : 1 }]}>
          <Text style={[styles.heading, layout.title, !isPrimary && layout.secondaryTitle]}>{goal.title}</Text>
          <Text style={[styles.small, layout.tag, { color: colors.orange }]}>{tag}</Text>
        </Pressable>
        {goal.progress ? <GoalTargetProgress amount={goal.progress} />
          : <Copy small>{checkIns} {checkIns === 1 ? 'check-in' : 'check-ins'} this week</Copy>}
      </View>;
    })}
    <CreateButton onPress={addGoal} />
  </Screen>;
}

const layout = StyleSheet.create({
  empty: { alignItems: 'center', gap: 12, paddingTop: 12 },
  emptyTitle: { textAlign: 'center', fontSize: 38, letterSpacing: -1 },
  emptyCopy: { textAlign: 'center', maxWidth: 290 },
  goal: { gap: 14, paddingBottom: 22, borderBottomWidth: StyleSheet.hairlineWidth },
  secondary: { width: '92%', alignSelf: 'center' },
  titleArea: { minHeight: 44, gap: 4 },
  title: { marginTop: 0, textAlign: 'center', fontSize: 40, letterSpacing: -1.1 },
  secondaryTitle: { fontSize: 29, letterSpacing: -.6 },
  tag: { alignSelf: 'flex-end', fontWeight: '600' },
});
