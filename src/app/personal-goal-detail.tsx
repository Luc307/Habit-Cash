import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GoalTargetProgress } from '../components/goal-target-progress';
import { Button, Copy, Field, Heading, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { activeRun, boundaryFor, dateAt, money, replay, weekday, type State } from '../domain/model';
import { GOAL_NOTES_MAX_LENGTH, parseGoalAmount, personalGoalHabits, personalGoals, personalGoalWeek, primaryPersonalGoal, setPrimaryPersonalGoal, updatePersonalGoalAmount, updatePersonalGoalNotes, type GoalProgress, type PersonalGoal } from '../domain/personal-stock-goal';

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
  const isPrimary = primaryPersonalGoal(state)?.id === goal.id;

  return <Screen title={goal.title} back backFallback="/goals" workspaceSpacing={20}>
    <View style={[styles.row, layout.actions]}>
      {isPrimary && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.accent }]}>Primary goal</Text>}
      <Button quiet onPress={edit} style={layout.editButton}>Edit goal</Button>
    </View>

    {goal.progress && <View style={layout.section}>
      <Heading>Amount target</Heading>
      <GoalAmount goalId={goal.id} amount={goal.progress} />
    </View>}

    <View style={layout.section}>
      <Heading>This week</Heading>
      <View style={[layout.weekSummary, { backgroundColor: colors.selected }]}>
        <View style={[styles.row, layout.weekTotals]}>
          <Text style={styles.subheading}>{checkIns(week.checkIns)}</Text>
          <Copy small>{week.stockGain >= .01 ? `+${stock(week.stockGain)} stock earned`
            : week.stockGain > 0 ? 'Under $0.01 stock earned' : 'No stock earned yet'}</Copy>
        </View>
        <WeekStrip days={week.days} today={(weekday(today) + 6) % 7} />
      </View>
    </View>

    <View style={layout.section}>
      <Heading>Linked habits</Heading>
      {habitRows.length > 0 &&
        <View>
          {habitRows.map(habit => {
            const progress = week.byHabit.get(habit.id);
            const gain = progress?.stockGain ?? 0;
            const status = habit.deleted ? 'Inactive' : habit.versions.at(-1)?.archived ? 'Archived' : habit.kind === 'quit' ? 'Quit' : undefined;
            return <View key={habit.id} style={[styles.row, layout.habit, { borderBottomColor: colors.divider }]}>
              <View style={layout.grow}>
                <Text style={styles.text}>{habit.title}</Text>
                <Copy small>{checkIns(progress?.checkIns ?? 0)} this week{status && ` · ${status}`}</Copy>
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

    {state.primaryPersonalGoalId !== goal.id && <Button quiet disabled={busy} style={layout.startButton}
      onPress={() => void act(next => setPrimaryPersonalGoal(next, goal.id))}>
      {isPrimary ? 'Keep as primary goal' : 'Set as primary goal'}
    </Button>}
    <GoalNotes goal={goal} />
  </Screen>;
}

function GoalNotes({ goal }: { goal: PersonalGoal }) {
  const { busy, act } = useStore();
  const { colors, styles } = useTheme();
  const [draft, setDraft] = useState<{ value: string; original: string } | null>(null);
  const notes = goal.notes ?? '';

  async function save() {
    if (draft && await act(state => updatePersonalGoalNotes(state, goal.id, draft.value, draft.original))) setDraft(null);
  }

  return <View style={[layout.section, layout.notes, { borderTopColor: colors.divider }]}>
    <Heading>Notes</Heading>
    {draft === null ? <>
      {notes !== '' && <Text selectable style={styles.text}>{notes}</Text>}
      <Button quiet disabled={busy} style={layout.startButton} onPress={() => setDraft({ value: notes, original: notes })}>
        {notes ? 'Edit notes' : 'Add notes'}
      </Button>
    </> : <>
      <Field label="Goal notes" placeholder="Write a note…" multiline autoFocus maxLength={GOAL_NOTES_MAX_LENGTH}
        style={layout.notesInput} value={draft.value} onChangeText={value => setDraft({ ...draft, value })} editable={!busy} />
      <View style={styles.row}>
        <Button primary disabled={busy} onPress={() => void save()}>Save notes</Button>
        <Button quiet disabled={busy} onPress={() => setDraft(null)}>Cancel</Button>
      </View>
    </>}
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
          backgroundColor: count ? colors.controlSurface : 'transparent',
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
    {draft === null ? <Button quiet style={layout.startButton} onPress={() => {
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
  section: { gap: 10 },
  actions: { justifyContent: 'space-between' },
  editButton: { minHeight: 48, marginLeft: 'auto' },
  startButton: { alignSelf: 'flex-start', minHeight: 48 },
  grow: { flex: 1, minWidth: 0 },
  compactButton: { minHeight: 48 },
  weekSummary: { borderRadius: 16, padding: 14, gap: 14 },
  weekTotals: { justifyContent: 'space-between', gap: 4 },
  week: { flexDirection: 'row', gap: 4 },
  day: { alignItems: 'center', flex: 1, minWidth: 0, gap: 5 },
  dayCount: { width: '100%', minHeight: 34, borderWidth: 1, borderRadius: 7, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  habit: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  notes: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  notesInput: { minHeight: 116, textAlignVertical: 'top' },
});
