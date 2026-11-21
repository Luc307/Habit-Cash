import { Text, View } from 'react-native';
import { Copy, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { earnedGoals, GOALS } from '../../domain/goals';
import { money, replay } from '../../domain/model';
import { useStore } from '../../data/store';

const threshold = (value: number) => `$${value.toLocaleString('en-US')}`;

export default function Goals() {
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  if (!state) return <Screen title="Goals" />;

  const earned = earnedGoals(state, now);
  const next = GOALS.find(goal => !earned.includes(goal));
  const active = GOALS.filter(goal => state.milestoneRewards?.some(claim => claim.goal === goal.value)).at(-1);
  const run = state.runs.at(-1);
  const value = run ? replay(state, now)[run.id].value : 0;
  const progress = next ? Math.min(1, Math.max(0, value / next.value)) : 1;

  return <Screen title="Goals">
    <View style={[styles.tile, { borderColor: colors.goal, gap: 12 }]}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name={next ? 'Flag' : 'Check'} color={colors.goal} size={24} />
        <Text accessibilityRole="header" style={[styles.subheading, { flex: 1 }]}>{next?.title ?? 'All stock goals complete'}</Text>
      </View>
      {next && <>
        <Copy>{money(Math.max(0, next.value - value))} to go · {threshold(next.value)} goal</Copy>
        <View accessibilityRole="progressbar" accessibilityLabel="Progress to next stock goal" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.divider }}>
          <View style={{ width: `${progress * 100}%`, height: '100%', borderRadius: 4, backgroundColor: colors.goal }} />
        </View>
        <Copy small>{next.reward}</Copy>
      </>}
    </View>
    <View style={{ gap: 8 }}>
      <Heading>Active reward</Heading>
      {active ? <><Text style={styles.buttonText}>{state.title ?? active.title}</Text><Copy>{active.reward}</Copy></>
        : <Copy>Reach your first stock goal to equip its title and habit boost.</Copy>}
    </View>
    <View style={{ gap: 12 }}>
      <Heading>Stock milestones</Heading>
      {GOALS.map(goal => {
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
