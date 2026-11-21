import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Copy, Divider, Field, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { earnedGoals, GOALS } from '../../domain/goals';
import { boundaryFor, dateAt, money, replay, type State } from '../../domain/model';
import { goalCheckInsThisWeek, latestStockGain, parseEuroAmount, personalGoalHabits, updatePersonalGoalAmount, type EuroProgress } from '../../domain/personal-stock-goal';
import { useStore } from '../../data/store';

const threshold = (value: number) => `$${value.toLocaleString('en-US')}`;
const euros = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const editGoal = () => router.push('/personal-stock-goal');

export default function Goals() {
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  const [milestonesOpen, setMilestonesOpen] = useState(false);
  if (!state) return <Screen title="Goals" />;

  const earned = earnedGoals(state, now);
  const next = GOALS.find(goal => !earned.includes(goal));
  const active = GOALS.filter(goal => state.milestoneRewards?.some(claim => claim.goal === goal.value)).at(-1);
  const run = state.runs.at(-1);
  const result = run ? replay(state, now)[run.id] : undefined;
  const value = result?.value ?? 0;
  const goal = state.personalGoal;

  return <Screen title="Goals">
    {goal ? <PersonalGoal state={state} now={now} gain={run && result ? latestStockGain(state, run.id, result.gains, goal.habits) : undefined} />
      : <View style={{ gap: 12 }}>
        <Heading>Personal goal</Heading>
        <Copy>Pick a goal that matters to you. Link the habits that help you get there.</Copy>
        <Button onPress={editGoal}>Set a personal goal</Button>
      </View>}
    <Divider tight />
    <View style={{ gap: 12 }}>
      <Heading>Stock milestones</Heading>
      <View style={[styles.tile, { borderColor: colors.goal, gap: 12 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={next ? 'Flag' : 'Check'} color={colors.goal} size={22} />
          <Text accessibilityRole="header" style={[styles.subheading, { flex: 1 }]}>{next?.title ?? 'All milestones reached'}</Text>
        </View>
        {next && <>
          <Copy>{money(Math.max(0, next.value - value)).replace('$ ', '$')} to go · {threshold(next.value)} stock milestone</Copy>
          <ProgressBar label="Progress to next stock goal" progress={value / next.value} color={colors.goal} />
          <Copy small>{next.reward}</Copy>
        </>}
      </View>
      {active && <Copy small>Equipped · {state.title ?? active.title} · {active.reward}</Copy>}
      <Button quiet onPress={() => setMilestonesOpen(open => !open)}>{milestonesOpen ? 'Hide milestone list' : `All milestones · ${earned.length} of ${GOALS.length} earned`}</Button>
      {milestonesOpen && GOALS.map(milestone => {
        const completed = earned.includes(milestone);
        return <View key={milestone.value} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingVertical: 10 }}>
          <Icon name={completed ? 'Check' : 'Flag'} color={completed ? colors.accent : colors.secondary} size={17} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.buttonText}>{milestone.title} · {threshold(milestone.value)}</Text>
            <Copy small>{milestone.reward}</Copy>
          </View>
          <Text style={[styles.small, { color: completed ? colors.accent : colors.secondary }]}>{completed ? 'Earned' : milestone === next ? 'Next' : 'Upcoming'}</Text>
        </View>;
      })}
    </View>
  </Screen>;
}

function PersonalGoal({ state, now, gain }: { state: State; now: number; gain?: ReturnType<typeof latestStockGain> }) {
  const { colors, styles } = useTheme();
  const goal = state.personalGoal!;
  const linked = personalGoalHabits(state.items).filter(habit => goal.habits.includes(habit.id));
  const count = goalCheckInsThisWeek(state, dateAt(now, state.zone, boundaryFor(state)));
  return <View style={{ gap: 12 }}>
    <Heading>Personal goal</Heading>
    <View style={[styles.tile, { gap: 16 }]}>
      <Text accessibilityRole="header" style={styles.subheading}>{goal.title}</Text>
      {goal.euro && <EuroAmount amount={goal.euro} />}
      <View style={{ gap: 5 }}>
        <Text style={styles.buttonText}>{count} linked {count === 1 ? 'check-in' : 'check-ins'} this week</Text>
        <Copy small>{linked.length ? linked.map(habit => habit.title).join(' · ') : 'Link a habit to count its check-ins toward this goal.'}</Copy>
        {gain && <Text style={[styles.small, { color: colors.accent }]}>{gain.title} · +{money(gain.gain).replace('$ ', '$')} stock</Text>}
      </View>
      <Button quiet onPress={editGoal}>Edit goal</Button>
    </View>
  </View>;
}

function EuroAmount({ amount }: { amount: EuroProgress }) {
  const { colors, styles } = useTheme();
  const { busy, act } = useStore();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const save = async () => {
    const cents = parseEuroAmount(draft ?? '');
    if (cents === null) { setError('Enter a valid amount with up to two decimal places.'); return; }
    if (await act(state => updatePersonalGoalAmount(state, cents))) setDraft(null);
  };
  return <View style={{ gap: 8 }}>
    <Text style={styles.text}>{euros.format(amount.current / 100)} of {euros.format(amount.target / 100)}</Text>
    <ProgressBar label="Progress toward your euro target" progress={amount.current / amount.target} color={colors.accent} />
    <Copy small>{amount.current >= amount.target ? 'Target reached' : `${euros.format((amount.target - amount.current) / 100)} to go`}</Copy>
    {draft === null ? <Button quiet style={{ alignSelf: 'flex-start' }} onPress={() => {
      setError('');
      setDraft(String(amount.current / 100));
    }}>Update amount</Button> : <>
      <Field label="Amount so far (€)" value={draft} onChangeText={value => { setDraft(value); setError(''); }} keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error} />
      <View style={styles.row}>
        <Button quiet disabled={busy} onPress={() => void save()}>Save amount</Button>
        <Button quiet disabled={busy} onPress={() => setDraft(null)}>Cancel</Button>
      </View>
    </>}
  </View>;
}

function ProgressBar({ label, progress, color }: { label: string; progress: number; color: string }) {
  const { colors } = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: percent }}
    style={{ height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.divider }}>
    <View style={{ width: `${percent}%`, height: '100%', borderRadius: 4, backgroundColor: color }} />
  </View>;
}
