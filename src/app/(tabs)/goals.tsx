import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Copy, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { earnedGoals, GOALS } from '../../domain/goals';
import { boundaryFor, dateAt, money, replay } from '../../domain/model';
import { goalCheckInsThisWeek, personalGoalHabits } from '../../domain/personal-stock-goal';
import { useStore } from '../../data/store';

const threshold = (value: number) => `$${value.toLocaleString('en-US')}`;
const euro = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR' });

export default function Goals() {
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  const [milestonesOpen, setMilestonesOpen] = useState(false);
  if (!state) return <Screen title="Goals" />;

  const earned = earnedGoals(state, now);
  const next = GOALS.find(goal => !earned.includes(goal));
  const active = GOALS.filter(goal => state.milestoneRewards?.some(claim => claim.goal === goal.value)).at(-1);
  const run = state.runs.at(-1);
  const value = run ? replay(state, now)[run.id].value : 0;
  const progress = next ? Math.min(1, Math.max(0, value / next.value)) : 1;
  const personal = state.personalGoal;
  const linked = personalGoalHabits(state.items).filter(habit => personal?.habits.includes(habit.id));
  const completed = goalCheckInsThisWeek(state, dateAt(now, state.zone, boundaryFor(state)));
  const euroProgress = personal?.euro;

  return <Screen title="Goals">
    <View style={{ gap: 12 }}>
      <Heading>Personal goal</Heading>
      {personal ? <View style={[styles.tile, { gap: 12 }]}>
        <Text accessibilityRole="header" style={styles.subheading}>{personal.title}</Text>
        {euroProgress && <>
          <Copy>{euro.format(euroProgress.current / 100)} of {euro.format(euroProgress.target / 100)}</Copy>
          <ProgressBar label="Progress toward your euro target" progress={euroProgress.current / euroProgress.target} color={colors.accent} />
          <Copy small>{euroProgress.current >= euroProgress.target ? 'Target reached' : `${euro.format((euroProgress.target - euroProgress.current) / 100)} to go`} · Amount entered by you</Copy>
        </>}
        {linked.length > 0 ? <>
          <Copy>{completed} linked {completed === 1 ? 'check-in' : 'check-ins'} this week</Copy>
          <Copy small>{linked.map(habit => habit.title).join(' · ')}</Copy>
        </> : <Copy small>Link a habit to track the actions that move you toward this goal.</Copy>}
        <Button quiet onPress={() => router.push('/personal-stock-goal')}>{euroProgress ? 'Update goal or amount' : 'Edit goal'}</Button>
      </View> : <>
        <Copy small>Choose something that matters to you and link the habits that help you get there.</Copy>
        <Button onPress={() => router.push('/personal-stock-goal')}>Set a personal goal</Button>
      </>}
    </View>
    <View style={{ gap: 12 }}>
    <Heading>Stock milestones</Heading>
    <View style={[styles.tile, { borderColor: colors.goal, gap: 12 }]}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name={next ? 'Flag' : 'Check'} color={colors.goal} size={24} />
        <Text accessibilityRole="header" style={[styles.subheading, { flex: 1 }]}>{next?.title ?? 'All stock goals complete'}</Text>
      </View>
      {next && <>
        <Copy>{money(Math.max(0, next.value - value))} to go · {threshold(next.value)} goal</Copy>
        <ProgressBar label="Progress to next stock goal" progress={progress} color={colors.goal} />
        <Copy small>{next.reward}</Copy>
      </>}
    </View>
    {active ? <Copy small>Active reward · {state.title ?? active.title} · {active.reward}</Copy> : null}
    <Button quiet onPress={() => setMilestonesOpen(open => !open)}>{milestonesOpen ? 'Hide milestones' : 'Show all milestones'}</Button>
    {milestonesOpen && GOALS.map(goal => {
        const completed = earned.includes(goal);
        return <View key={goal.value} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: 12 }}>
          <Icon name={completed ? 'Check' : 'Flag'} color={completed ? colors.accent : colors.secondary} size={18} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.buttonText}>{goal.title} · {threshold(goal.value)}</Text>
            <Copy small>{goal.reward}</Copy>
          </View>
          {completed && <Text style={[styles.small, { color: colors.accent }]}>Earned</Text>}
        </View>;
      })}
    </View>
  </Screen>;
}

function ProgressBar({ label, progress, color }: { label: string; progress: number; color: string }) {
  const { colors } = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: percent }}
    style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.divider }}>
    <View style={{ width: `${percent}%`, height: '100%', borderRadius: 4, backgroundColor: color }} />
  </View>;
}
