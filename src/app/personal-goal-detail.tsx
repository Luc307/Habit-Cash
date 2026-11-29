import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GoalTargetProgress } from '../components/goal-target-progress';
import { Button, Copy, Field, Heading, Icon, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { activeRun, boundaryFor, dateAt, money, replay, weekday, type State } from '../domain/model';
import { parseGoalAmount, personalGoalHabits, personalGoals, personalGoalWeek, primaryPersonalGoal, setPrimaryPersonalGoal, updatePersonalGoalAmount, type GoalProgress, type PersonalGoal } from '../domain/personal-stock-goal';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const checkIns = (count: number) => count === 1 ? '1 check-in' : count + ' check-ins';
const stock = (value: number) => money(value).replace('$ ', '$');
const editGoal = (id: string) => router.push({ pathname: '/personal-stock-goal', params: { id } });

export default function PersonalGoalDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, now } = useStore();
  const goal = state && personalGoals(state).find(item => item.id === id);
  if (state && goal) return <GoalDetail key={goal.id} state={state} now={now} goal={goal} />;
  return <Screen title="Goal" back backFallback="/goals">
    {state && <Copy>This goal no longer exists.</Copy>}
  </Screen>;
}

function GoalDetail({ state, now, goal }: { state: State; now: number; goal: PersonalGoal }) {
  const { busy, act } = useStore();
  const { colors, styles } = useTheme();
  const edit = () => editGoal(goal.id);

  const today = dateAt(now, state.zone, boundaryFor(state));
  const habits = personalGoalHabits(state.items);
  const linked = habits.filter(habit => goal.habits.includes(habit.id));
  const run = activeRun(state) ?? state.runs.at(-1);
  const result = run ? replay(state, now)[run.id] : undefined;
  const week = personalGoalWeek(state, goal.habits, today, run?.id, result?.gains);
  const linkedIds = new Set(linked.map(habit => habit.id));
  const creditedInactive = state.items.filter(item => week.byHabit.has(item.id) && !linkedIds.has(item.id));
  const habitRows = [...linked, ...creditedInactive];

  return <Screen title={goal.title} back backFallback="/goals" workspaceSpacing={32}>
    {goal.progress && <View style={layout.section}>
      <Heading>Amount target</Heading>
      <GoalAmount goalId={goal.id} amount={goal.progress} />
    </View>}

    <View style={layout.section}>
      <Heading>This week</Heading>
      <View style={[styles.tile, layout.section]}>
        <Text style={styles.subheading}>{checkIns(week.checkIns)}</Text>
        <WeekStrip days={week.days} today={(weekday(today) + 6) % 7} />
      </View>
    </View>

    <View style={styles.row}>
      {state.primaryPersonalGoalId === goal.id
        ? <Text accessibilityLiveRegion="polite" style={[styles.buttonText, { color: colors.accent }]}>Primary goal</Text>
        : <Button quiet disabled={busy} style={layout.compactButton}
          onPress={() => void act(next => setPrimaryPersonalGoal(next, goal.id))}>
          {primaryPersonalGoal(state)?.id === goal.id ? 'Keep as primary goal' : 'Set as primary goal'}
        </Button>}
      <Button quiet onPress={edit} style={layout.compactButton}>Edit goal</Button>
    </View>

    <View style={layout.section}>
      <Heading>Linked habits</Heading>
      {habitRows.length > 0 &&
        <View>
          {habitRows.map(habit => {
            const progress = week.byHabit.get(habit.id);
            const gain = progress?.stockGain ?? 0;
            return <View key={habit.id} style={[styles.row, layout.habit, { borderBottomColor: colors.divider }]}>
              <View style={layout.grow}>
                <Text style={styles.text}>{habit.title}</Text>
                <Copy small>{checkIns(progress?.checkIns ?? 0)} this week{!linkedIds.has(habit.id) && ' · Inactive'}</Copy>
              </View>
              {gain > 0 && <Text style={[styles.buttonText, { color: colors.accent }]}>{gain >= .01 ? `+${stock(gain)}` : 'Under $0.01'} stock</Text>}
            </View>;
          })}
        </View>}
      {linked.length === 0 && <>
        <Copy>Link an existing habit so its check-ins count toward this goal.</Copy>
        {habits.length
          ? <Button primary onPress={edit}>Link habits</Button>
          : <Button primary onPress={() => router.navigate('/habits')}>Create a habit in Plan</Button>}
      </>}
    </View>

    <View style={layout.section}>
      <Heading>Stock earned this week</Heading>
      <View style={layout.stock}>
        <Icon name="Tracking" size={20} color={colors.accent} />
        <View style={layout.grow}>
          <Text style={styles.text}>{week.stockGain >= .01 ? '+' + stock(week.stockGain) + ' earned by linked habits'
            : week.stockGain > 0 ? 'Linked habits earned under $0.01' : 'No stock earned by linked habits yet'}</Text>
          {result && <Copy small>Fictional stock value · {stock(result.value)}</Copy>}
        </View>
      </View>
    </View>
  </Screen>;
}

function WeekStrip({ days, today }: { days: number[]; today: number }) {
  const { colors, styles } = useTheme();
  return <View style={layout.week}>
    {days.map((count, index) => {
      const current = index === today;
      const day = weekdays[index];
      return <View key={day} accessible accessibilityLabel={`${day}${current ? ', today' : ''}, ${index > today ? 'upcoming' : checkIns(count)}`} style={layout.day}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.small, current && { color: colors.text, fontWeight: '700' }]}>{day.slice(0, 3)}</Text>
        <View style={[layout.dayCount, {
          borderColor: current ? colors.text : count ? colors.accent : colors.divider,
          backgroundColor: count ? colors.selected : index > today ? 'transparent' : colors.empty,
        }]}>
          {count > 0 && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonText, { fontVariant: ['tabular-nums'] }]}>{count}</Text>}
        </View>
      </View>;
    })}
  </View>;
}

function GoalAmount({ goalId, amount }: { goalId: string; amount: GoalProgress }) {
  const { styles } = useTheme();
  const { busy, act } = useStore();
  const [draft, setDraft] = useState<{ value: string; original: GoalProgress } | null>(null);
  const [error, setError] = useState('');
  const save = async () => {
    const current = parseGoalAmount(draft?.value ?? '');
    if (current === null) { setError('Enter an amount with up to two decimal places.'); return; }
    if (await act(state => updatePersonalGoalAmount(state, goalId, current, draft?.original))) setDraft(null);
  };
  return <View style={layout.section}>
    <GoalTargetProgress amount={amount} showRemaining />
    {draft === null ? <Button quiet style={{ ...layout.compactButton, alignSelf: 'flex-start' }} onPress={() => {
      setError('');
      setDraft({ value: String(amount.current / 100), original: amount });
    }}>Update amount</Button> : <>
      <Field label={amount.unit ? 'Amount so far (' + amount.unit + ')' : 'Amount so far'} value={draft.value} onChangeText={value => { setDraft({ ...draft, value }); setError(''); }} keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error} />
      <View style={styles.row}>
        <Button primary disabled={busy} onPress={() => void save()}>Save amount</Button>
        <Button quiet style={layout.compactButton} disabled={busy} onPress={() => setDraft(null)}>Cancel</Button>
      </View>
    </>}
  </View>;
}

const layout = StyleSheet.create({
  section: { gap: 14 },
  grow: { flex: 1, minWidth: 0 },
  compactButton: { minHeight: 48 },
  week: { flexDirection: 'row', gap: 4 },
  day: { alignItems: 'center', flex: 1, minWidth: 0, gap: 5 },
  dayCount: { width: '100%', minHeight: 34, borderWidth: 1, borderRadius: 7, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  stock: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  habit: { paddingVertical: 14, borderBottomWidth: 1 },
});
