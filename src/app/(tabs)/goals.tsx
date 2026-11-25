import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GoalTargetProgress } from '../../components/goal-target-progress';
import { Button, Copy, Heading, Icon, Screen, useTheme } from '../../components/ui';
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
  if (!primary) return <Screen title="Goals" workspaceSpacing={30}>
    <View style={[styles.tile, layout.focus]}>
      <Icon name="Flag" color={colors.accent} size={32} />
      <Heading>What are you working toward?</Heading>
      <Copy>Set a goal and link habits that move you toward it.</Copy>
      <Button onPress={addGoal}>Set a goal</Button>
    </View>
  </Screen>;

  const others = goals.filter(goal => goal.id !== primary.id);
  const count = primary.progress ? 0 : personalGoalWeek(state, primary.habits, dateAt(now, state.zone, boundaryFor(state))).checkIns;

  return <Screen title="Goals" workspaceSpacing={32}>
    <View style={[styles.tile, layout.focus]}>
      <View style={layout.label}>
        <Icon name="Flag" color={colors.accent} size={22} />
        <Text style={[styles.buttonText, layout.labelText, { color: colors.accent }]}>Primary goal</Text>
      </View>
      <Text accessibilityRole="header" style={[styles.heading, layout.title]}>{primary.title}</Text>
      {primary.progress
        ? <GoalTargetProgress amount={primary.progress} />
        : <View>
          <Text style={styles.subheading}>{count === 1 ? '1 check-in' : count + ' check-ins'} this week</Text>
          {!primary.habits.length && <Copy small>Link habits to track check-ins here.</Copy>}
        </View>}
      <Button onPress={() => openGoal(primary.id)} label={'View goal: ' + primary.title}>View goal</Button>
    </View>

    {others.length > 0 && <View style={layout.list}>
      <Heading>Other goals</Heading>
      {others.map(goal => <Pressable key={goal.id} accessibilityRole="button" onPress={() => openGoal(goal.id)}
        style={({ pressed }) => [layout.goalRow, { borderBottomColor: colors.divider, opacity: pressed ? .65 : 1 }]}>
        <Text style={[styles.text, layout.goalName]}>{goal.title}</Text>
        <Icon name="Chevron" color={colors.accent} size={20} />
      </Pressable>)}
    </View>}

    <Button quiet onPress={addGoal}>Add goal</Button>
  </Screen>;
}

const layout = StyleSheet.create({
  focus: { paddingVertical: 28, gap: 24 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  labelText: { flexShrink: 1 },
  title: { marginTop: 0, fontSize: 36, letterSpacing: -.9 },
  list: { gap: 2 },
  goalRow: { minHeight: 62, paddingVertical: 17, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: 1 },
  goalName: { flex: 1, fontWeight: '600' },
});
