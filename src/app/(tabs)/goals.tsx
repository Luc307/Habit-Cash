import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Copy, Divider, Field, Heading, Icon, Screen, useTheme } from '../../components/ui';
import { useStore } from '../../data/store';
import { activeRun, boundaryFor, dateAt, money, replay, weekday, type State } from '../../domain/model';
import { parseGoalAmount, personalGoalHabits, personalGoals, personalGoalWeek, updatePersonalGoalAmount, type GoalProgress, type PersonalGoal } from '../../domain/personal-stock-goal';

const euros = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const checkIns = (count: number) => `${count} check-in${count === 1 ? '' : 's'}`;
const stock = (value: number) => money(value).replace('$ ', '$');
const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const addGoal = () => router.push('/personal-stock-goal');
const editGoal = (id: string) => router.push({ pathname: '/personal-stock-goal', params: { id } });
const amountLabel = (scaled: number, unit: string) =>
  unit === '€' ? euros.format(scaled / 100) : [numbers.format(scaled / 100), unit].filter(Boolean).join(' ');

export default function Goals() {
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  const [selected, setSelected] = useState<string>();
  if (!state) return <Screen title="Goals" />;
  const goals = personalGoals(state);
  const goal = goals.find(item => item.id === selected) ?? goals[0];
  if (!goal) return <Screen title="Goals">
    <View style={[styles.tile, layout.section]}>
      <Icon name="Flag" color={colors.accent} size={30} />
      <Text accessibilityRole="header" style={[styles.heading, layout.goalTitle]}>What are you working toward?</Text>
      <Copy>Set a goal and link habits that move you toward it. See your linked check-ins and how much stock they earn each week.</Copy>
      <Button onPress={addGoal}>Set a personal goal</Button>
    </View>
  </Screen>;

  return <Screen title="Goals">
    <View style={layout.section}>
      <View style={[styles.row, layout.split]}>
        <Text accessibilityRole="header" style={styles.subheading}>Personal goals</Text>
        <Button quiet style={layout.compactButton} onPress={addGoal}>Add goal</Button>
      </View>
      {goals.length > 1 && <View style={styles.row}>
        {goals.map(item => <Button key={item.id} quiet style={{ ...layout.compactButton, maxWidth: '100%' }}
          selected={item.id === goal.id} onPress={() => setSelected(item.id)}>{item.title}</Button>)}
      </View>}
    </View>
    <GoalDetail key={goal.id} state={state} now={now} goal={goal} />
  </Screen>;
}

function GoalDetail({ state, now, goal }: { state: State; now: number; goal: PersonalGoal }) {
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

  return <View style={layout.detail}>
    <View style={layout.section}>
      <View style={[styles.row, layout.split]}>
        <Text accessibilityRole="header" style={[styles.heading, layout.goalTitle, layout.grow]}>{goal.title}</Text>
        <Button quiet onPress={edit} style={layout.compactButton}>Edit goal</Button>
      </View>
      <View style={[styles.tile, layout.section]}>
        <View style={[styles.row, layout.split]}>
          <Text accessibilityRole="header" style={styles.subheading}>This week</Text>
          <Text style={[styles.buttonText, { color: colors.accent }]}>{checkIns(week.checkIns)}</Text>
        </View>
        <WeekStrip days={week.days} today={(weekday(today) + 6) % 7} />
        <View style={[layout.stock, { borderTopColor: colors.divider }]}>
          <Icon name="Tracking" size={20} color={colors.accent} />
          <View style={layout.grow}>
            <Text style={styles.buttonText}>{week.stockGain >= .01 ? `+${stock(week.stockGain)} earned by linked habits`
              : week.stockGain > 0 ? 'Linked habits earned under $0.01' : 'No stock earned by linked habits yet this week'}</Text>
            {result && <Copy small>Fictional stock value · {stock(result.value)}</Copy>}
          </View>
        </View>
      </View>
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
          ? <Button onPress={edit}>Link habits</Button>
          : <Button onPress={() => router.navigate('/habits')}>Create a habit in Plan</Button>}
      </>}
    </View>

    {goal.progress && <View style={layout.section}>
      <Divider tight />
      <Heading>Amount target</Heading>
      <GoalAmount goalId={goal.id} amount={goal.progress} />
    </View>}
  </View>;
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
  const { colors, styles } = useTheme();
  const { busy, act } = useStore();
  const [draft, setDraft] = useState<{ value: string; original: GoalProgress } | null>(null);
  const [error, setError] = useState('');
  const percent = Math.min(100, Math.round(amount.current / amount.target * 100));
  const save = async () => {
    const current = parseGoalAmount(draft?.value ?? '');
    if (current === null) { setError('Enter an amount with up to two decimal places.'); return; }
    if (await act(state => updatePersonalGoalAmount(state, goalId, current, draft?.original))) setDraft(null);
  };
  return <View style={layout.section}>
    <View style={layout.amount}>
      <Text style={styles.subheading}>{amountLabel(amount.current, amount.unit)} of {amountLabel(amount.target, amount.unit)}</Text>
      <View accessibilityRole="progressbar" accessibilityLabel="Progress toward your amount target"
        accessibilityValue={{ min: 0, max: 100, now: percent }} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} style={[layout.meter, { backgroundColor: colors.divider }]}>
        <View style={[layout.meter, { width: `${percent}%`, backgroundColor: colors.accent }]} />
      </View>
      <Copy small>{amount.current >= amount.target ? 'Target reached' : `${amountLabel(amount.target - amount.current, amount.unit)} to go`} · Tracked manually</Copy>
    </View>
    {draft === null ? <Button quiet style={{ ...layout.compactButton, alignSelf: 'flex-start' }} onPress={() => {
      setError('');
      setDraft({ value: String(amount.current / 100), original: amount });
    }}>Update amount</Button> : <>
      <Field label={amount.unit ? 'Amount so far (' + amount.unit + ')' : 'Amount so far'} value={draft.value} onChangeText={value => { setDraft({ ...draft, value }); setError(''); }} keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error} />
      <View style={styles.row}>
        <Button disabled={busy} onPress={() => void save()}>Save amount</Button>
        <Button quiet style={layout.compactButton} disabled={busy} onPress={() => setDraft(null)}>Cancel</Button>
      </View>
    </>}
  </View>;
}

const layout = StyleSheet.create({
  section: { gap: 14 },
  detail: { gap: 30 },
  split: { justifyContent: 'space-between' },
  goalTitle: { marginTop: 0, fontSize: 32 },
  grow: { flex: 1, minWidth: 0 },
  compactButton: { minHeight: 48 },
  week: { flexDirection: 'row', gap: 4 },
  day: { alignItems: 'center', flex: 1, minWidth: 0, gap: 5 },
  dayCount: { width: '100%', minHeight: 34, borderWidth: 1, borderRadius: 7, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  stock: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 12, borderTopWidth: 1 },
  habit: { paddingVertical: 10, borderBottomWidth: 1 },
  amount: { gap: 8 },
  meter: { height: 8, borderRadius: 4 },
});
