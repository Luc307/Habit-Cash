import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { EditorActions } from '../components/editor-actions';
import { useFeedback } from '../components/feedback';
import { Button, Confirm, Copy, Divider, Field, Heading, Icon, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import { id, type State } from '../domain/model';
import { deletePersonalGoal, GOAL_UNIT_MAX_LENGTH, PERSONAL_GOAL_MAX_LENGTH, parseGoalAmount, personalGoalHabits, personalGoals, savePersonalGoal, type PersonalGoal } from '../domain/personal-stock-goal';

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/goals');
}

function GoalEditor({ state, goal }: { state: State; goal?: PersonalGoal }) {
  const { busy, act } = useStore();
  const { colors, styles } = useTheme();
  const feedback = useFeedback();
  const saving = useRef(false);
  const draftId = useRef<string>(undefined);
  const left = useRef(false);
  const original = useRef(goal);
  const [name, setName] = useState(goal?.title ?? '');
  const [selected, setSelected] = useState(goal?.habits ?? []);
  const [trackAmount, setTrackAmount] = useState(!!goal?.progress);
  const [target, setTarget] = useState(goal?.progress ? String(goal.progress.target / 100) : '');
  const [amount, setAmount] = useState(goal?.progress ? String(goal.progress.current / 100) : '');
  const [unit, setUnit] = useState(goal?.progress?.unit ?? '');
  const [error, setError] = useState<'target' | 'amount'>();
  const [removing, setRemoving] = useState(false);
  const habits = personalGoalHabits(state.items);

  useEffect(() => {
    if (!goal && draftId.current && !left.current && personalGoals(state).some(item => item.id === draftId.current)) {
      left.current = true;
      leave();
    }
  }, [goal, state]);

  async function save() {
    if (saving.current) return;
    const targetValue = parseGoalAmount(target);
    const current = amount.trim() ? parseGoalAmount(amount) : 0;
    if (trackAmount && !targetValue) { setError('target'); return; }
    if (trackAmount && current === null) { setError('amount'); return; }
    const progress = trackAmount && targetValue && current !== null ? { target: targetValue, current, unit } : undefined;
    saving.current = true;
    try {
      const identity = goal ? { id: goal.id, expected: original.current } : { id: draftId.current ??= id(), create: true };
      if (await act(next => { savePersonalGoal(next, name, selected, progress, identity); }) && goal) leave();
    } finally { saving.current = false; }
  }

  async function remove() {
    if (!goal || busy || saving.current) return;
    saving.current = true;
    try {
      if (await act(next => deletePersonalGoal(next, goal.id))) router.dismissTo('/goals');
    } finally { saving.current = false; }
  }

  return <View style={{ gap: 22 }}>
    <View style={{ backgroundColor: colors.selected, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 22 }}>
      <Field label="What are you working toward?" labelStyle={{ ...styles.subheading, color: colors.accent }}
        placeholder="Run my first 5K" value={name} onChangeText={setName}
        maxLength={PERSONAL_GOAL_MAX_LENGTH} editable={!busy} />
    </View>
    <Divider />
    <View style={{ gap: 10 }}>
      <Heading>Link habits</Heading>
      <Copy small>{habits.length ? 'Select the habits that help you reach this goal.' : 'Create a habit in Plan, then return here to link it.'}</Copy>
      {habits.length > 0 && <View>
        {habits.map(habit => {
          const checked = selected.includes(habit.id);
          const archived = habit.versions.at(-1)?.archived;
          const type = habit.kind === 'quit' ? (archived ? 'Archived Quit' : 'Quit') : archived ? 'Archived habit' : undefined;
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
            style={({ pressed }) => [layout.habitOption, { borderBottomColor: colors.divider,
              backgroundColor: pressed || checked ? colors.selected : 'transparent', opacity: busy ? .5 : 1 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.text}>{habit.title}</Text>
              {type && <Copy small>{type}</Copy>}
            </View>
            <View style={[layout.checkbox, { borderColor: checked ? colors.accent : colors.controlBorder,
              backgroundColor: checked ? colors.accent : 'transparent' }]}>
              {checked && <Icon name="Check" size={16} color={colors.background} />}
            </View>
          </Pressable>;
        })}
      </View>}
    </View>
    <Divider />
    <View style={{ gap: 10 }}>
      <Button quiet style={{ alignSelf: 'flex-start', minHeight: 48 }} disabled={busy} onPress={() => {
        setTrackAmount(value => !value);
        setError(undefined);
      }}>{trackAmount ? 'Remove amount target' : 'Add an amount target'}</Button>
      {trackAmount && <>
        <Field label="Target amount" value={target} onChangeText={value => { setTarget(value); setError(undefined); }}
          keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error === 'target' ? 'Enter a target above zero with up to two decimal places.' : undefined} />
        <Field label="Amount so far" value={amount} onChangeText={value => { setAmount(value); setError(undefined); }}
          keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error === 'amount' ? 'Enter a valid amount with up to two decimal places.' : undefined} />
        <Field label="Unit (optional)" placeholder="Books, km, €, …" value={unit} onChangeText={setUnit}
          maxLength={GOAL_UNIT_MAX_LENGTH} editable={!busy} />
      </>}
    </View>
    {removing ? <Confirm title="Delete this goal?" action="Delete goal" onConfirm={() => void remove()} onCancel={() => setRemoving(false)}>
      The goal and its tracked amount will be deleted.
    </Confirm> : <EditorActions busy={busy} saveDisabled={!name.trim()} saveLabel={goal ? 'Save' : 'Create'}
      onSave={() => void save()} onDelete={goal ? () => setRemoving(true) : undefined} />}
  </View>;
}

const layout = StyleSheet.create({
  habitOption: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8,
    paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  checkbox: { width: 22, height: 22, borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
});

export default function PersonalStockGoal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useStore();
  const goal = state && id ? personalGoals(state).find(item => item.id === id) : undefined;
  return <Screen title={id ? 'Edit goal' : 'Create goal'} back backFallback="/goals">
    {state && (id && !goal ? <Copy>This goal no longer exists.</Copy> : <GoalEditor key={id ?? 'new'} state={state} goal={goal} />)}
  </Screen>;
}
