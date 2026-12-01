import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GoalTargetProgress } from '../components/goal-target-progress';
import { useFeedback } from '../components/feedback';
import { Button, Confirm, Copy, Field, FieldError, Heading, Icon, Input, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { activeRun, boundaryFor, dateAt, money, replay, weekday, type State } from '../domain/model';
import {
  deletePersonalGoal, GOAL_NOTES_MAX_LENGTH, GOAL_UNIT_MAX_LENGTH, parseGoalAmount, PERSONAL_GOAL_MAX_LENGTH,
  personalGoalHabits, personalGoals, personalGoalWeek, primaryPersonalGoal, savePersonalGoal, setPrimaryPersonalGoal,
  updatePersonalGoalNotes, type PersonalGoal,
} from '../domain/personal-stock-goal';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const checkIns = (count: number) => count === 1 ? '1 check-in' : count + ' check-ins';
const stock = (value: number) => money(value).replace('$ ', '$');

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
  const feedback = useFeedback();
  const [original] = useState(goal);
  const [title, setTitle] = useState(goal.title);
  const [selected, setSelected] = useState(goal.habits);
  const [notes, setNotes] = useState(goal.notes ?? '');
  const [target, setTarget] = useState(goal.progress ? String(goal.progress.target / 100) : '');
  const [amount, setAmount] = useState(goal.progress ? String(goal.progress.current / 100) : '');
  const [unit, setUnit] = useState(goal.progress?.unit ?? '');
  const [editingAmount, setEditingAmount] = useState<'amount' | 'target'>();
  const [amountError, setAmountError] = useState('');
  const [makePrimary, setMakePrimary] = useState(false);
  const [removing, setRemoving] = useState(false);
  const submitting = useRef(false);

  const today = dateAt(now, state.zone, boundaryFor(state));
  const run = activeRun(state) ?? state.runs.at(-1);
  const result = run ? replay(state, now)[run.id] : undefined;
  const week = personalGoalWeek(state, selected, today, run?.id, result?.gains);
  const isPrimary = primaryPersonalGoal(state)?.id === goal.id;
  const habits = personalGoalHabits(state.items);
  const habitIds = new Set(habits.map(item => item.id));
  const habitRows = [...habits, ...state.items.filter(item => original.habits.includes(item.id) && !habitIds.has(item.id))];
  const targetValue = parseGoalAmount(target);
  const current = amount.trim() ? parseGoalAmount(amount) : 0;
  const progress = targetValue && current !== null ? { target: targetValue, current, unit } : undefined;

  async function save() {
    if (busy || submitting.current || !title.trim()) return;
    if ((target.trim() || amount.trim()) && !progress) {
      setAmountError(!targetValue ? 'Enter a target above zero.' : 'Enter a valid amount with up to two decimal places.');
      return;
    }
    submitting.current = true;
    try {
      await act(next => {
        savePersonalGoal(next, title, selected, progress, { id: goal.id, expected: original });
        if (notes.trim() !== (original.notes ?? '')) updatePersonalGoalNotes(next, goal.id, notes, original.notes ?? '');
        if (makePrimary) setPrimaryPersonalGoal(next, goal.id);
      }, () => router.dismissTo('/goals'));
    } finally { submitting.current = false; }
  }

  async function remove() {
    if (busy || submitting.current) return;
    submitting.current = true;
    try {
      await act(next => deletePersonalGoal(next, goal.id), () => router.dismissTo('/goals'));
    } finally { submitting.current = false; }
  }

  const titleControl = <View style={layout.nameRow}>
    <Text aria-hidden style={[styles.title, layout.nameText, layout.nameMeasure]}>{title || 'Goal name'}</Text>
    <Input accessibilityLabel="Goal name" value={title} onChangeText={value => setTitle(value.replace(/[\r\n]+/g, ' '))} placeholder="Goal name"
      maxLength={PERSONAL_GOAL_MAX_LENGTH} editable={!busy} multiline returnKeyType="done" submitBehavior="blurAndSubmit"
      style={{ ...styles.title, ...layout.nameInput, ...layout.nameText }} />
    <View pointerEvents="none" style={layout.nameIcon}><Icon name="Edit" size={18} color="#FFF9F1" /></View>
  </View>;

  return <Screen hero={titleControl} back backFallback="/goals" workspaceSpacing={20}>
    <View style={layout.section}>
      <Heading>Amount target</Heading>
      {progress && <GoalTargetProgress amount={progress} showRemaining />}
      <View style={layout.amountRow}>
        {([
          { key: 'amount', label: 'Amount so far', value: amount },
          { key: 'target', label: 'Target amount', value: target },
        ] as const).map(({ key, label, value }) => <Button key={key} quiet label={`Set ${label.toLowerCase()}`}
          disabled={busy} selected={editingAmount === key} style={layout.amountButton}
          onPress={() => setEditingAmount(active => active === key ? undefined : key)}>
          {value ? `${label}: ${value}` : label}
        </Button>)}
      </View>
      {editingAmount && <Field key={editingAmount} label={editingAmount === 'amount' ? 'Amount so far' : 'Target amount'} autoFocus
        keyboardType="decimal-pad" maxLength={12} editable={!busy} value={editingAmount === 'amount' ? amount : target}
        onChangeText={text => { (editingAmount === 'amount' ? setAmount : setTarget)(text); setAmountError(''); }} />}
      <FieldError>{amountError}</FieldError>
      {editingAmount === 'target' && <View style={[styles.row, layout.amountSettings]}>
        <View style={layout.grow}>
          <Field label="Unit (optional)" placeholder="Books, km, €, …" value={unit} onChangeText={setUnit}
            maxLength={GOAL_UNIT_MAX_LENGTH} editable={!busy} />
        </View>
        {(target !== '' || amount !== '') && <Button quiet style={layout.removeTarget} disabled={busy} onPress={() => {
          setTarget(''); setAmount(''); setUnit(''); setAmountError(''); setEditingAmount(undefined);
        }}>Remove target</Button>}
      </View>}
    </View>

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
      {habitRows.length > 0 ? <View style={layout.habitGrid}>
        {habitRows.map(habit => {
          const checked = selected.includes(habit.id);
          const stats = week.byHabit.get(habit.id);
          const gain = stats?.stockGain ?? 0;
          const status = !habitIds.has(habit.id) ? 'Inactive' : habit.versions.at(-1)?.archived ? 'Archived' : habit.kind === 'quit' ? 'Quit' : undefined;
          const toggle = () => {
            feedback('tap');
            setSelected(ids => ids.includes(habit.id) ? ids.filter(id => id !== habit.id) : [...ids, habit.id]);
          };
          const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
            if (event.key !== ' ') return;
            event.preventDefault();
            if (!busy && !event.repeat) toggle();
          };
          return <Pressable key={habit.id} accessibilityRole="checkbox" aria-checked={checked} accessibilityState={{ checked, disabled: busy }}
            disabled={busy} onPress={toggle} {...(Platform.OS === 'web' && { onKeyDown })}
            style={({ pressed }) => [layout.habitBox, { backgroundColor: checked ? colors.selected : colors.empty,
              borderColor: checked ? colors.accent : colors.divider, opacity: pressed || busy ? .75 : 1 }]}>
            <View style={layout.grow}>
              <Text style={[styles.buttonText, !checked && { color: colors.secondary }]}>{habit.title}</Text>
              {checked && <Copy small>{checkIns(stats?.checkIns ?? 0)} this week{gain >= .01 ? ` · +${stock(gain)}` : gain > 0 ? ' · Under $0.01' : ''}</Copy>}
              {status && <Copy small>{status}</Copy>}
            </View>
            <View style={[layout.check, { borderColor: checked ? colors.accent : colors.controlBorder,
              backgroundColor: checked ? colors.accent : 'transparent' }]}>
              {checked && <Icon name="Check" size={14} color={colors.background} />}
            </View>
          </Pressable>;
        })}
      </View> : <Button quiet onPress={() => router.navigate('/habits')}>Create a habit in Plan</Button>}
    </View>

    {state.primaryPersonalGoalId === goal.id
      ? <Text style={[styles.small, { color: colors.accent }]}>Primary goal</Text>
      : <Button quiet selected={makePrimary} disabled={busy} style={layout.startButton} onPress={() => setMakePrimary(value => !value)}>
        {isPrimary ? 'Keep as primary goal' : 'Set as primary goal'}
      </Button>}

    <View style={[layout.section, layout.notes, { borderTopColor: colors.divider }]}>
      <Heading>Notes</Heading>
      <Input accessibilityLabel="Goal notes" placeholder="Write a note…" multiline maxLength={GOAL_NOTES_MAX_LENGTH}
        style={layout.notesInput} value={notes} onChangeText={setNotes} editable={!busy} />
    </View>

    {removing ? <Confirm title="Delete this goal?" action="Delete goal" disabled={busy}
      onConfirm={() => void remove()} onCancel={() => setRemoving(false)}>
      The goal, its notes and tracked amount will be deleted.
    </Confirm> : <View style={layout.amountRow}>
      <Button primary style={layout.grow} disabled={busy || !title.trim()} onPress={() => void save()}>Save</Button>
      <Button quiet style={layout.grow} solid={{ background: colors.dangerSurface, text: colors.danger }}
        disabled={busy} onPress={() => setRemoving(true)}>Delete goal</Button>
    </View>}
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
          backgroundColor: count ? colors.controlSurface : 'transparent',
        }]}>
          {count > 0 && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.buttonText, { fontVariant: ['tabular-nums'] }]}>{count}</Text>}
        </View>
      </View>;
    })}
  </View>;
}

const layout = StyleSheet.create({
  section: { gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  nameRow: { marginTop: 8, minHeight: 48 },
  nameText: { color: '#FFF9F1', fontSize: 38, lineHeight: 44, letterSpacing: -1.05, includeFontPadding: false, paddingRight: 28 },
  nameMeasure: { opacity: 0, minHeight: 48 },
  nameInput: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', paddingHorizontal: 0, paddingVertical: 0, borderWidth: 0,
    backgroundColor: 'transparent', textAlignVertical: 'top' },
  nameIcon: { position: 'absolute', right: 0, top: 13 },
  amountRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  amountButton: { flex: 1, minWidth: 0, minHeight: 48 },
  amountSettings: { alignItems: 'flex-end' },
  removeTarget: { alignSelf: 'flex-end' },
  startButton: { minHeight: 48, alignSelf: 'flex-start' },
  weekSummary: { borderRadius: 16, padding: 14, gap: 14 },
  weekTotals: { justifyContent: 'space-between', gap: 4 },
  week: { flexDirection: 'row', gap: 4 },
  day: { alignItems: 'center', flex: 1, minWidth: 0, gap: 5 },
  dayCount: { width: '100%', minHeight: 34, borderWidth: 1, borderRadius: 7, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  habitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  habitBox: { flexBasis: '46%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1, padding: 10 },
  check: { width: 20, height: 20, borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  notes: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  notesInput: { minHeight: 116, textAlignVertical: 'top' },
});
