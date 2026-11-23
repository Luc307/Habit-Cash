import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Confirm, Copy, Divider, Field, Heading, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import type { State } from '../domain/model';
import { PERSONAL_GOAL_MAX_LENGTH, parseEuroAmount, personalGoalHabits, savePersonalGoal } from '../domain/personal-stock-goal';

function GoalEditor({ state }: { state: State }) {
  const { busy, act } = useStore();
  const { styles } = useTheme();
  const goal = state.personalGoal;
  const [name, setName] = useState(goal?.title ?? '');
  const [selected, setSelected] = useState(goal?.habits ?? []);
  const [trackEuros, setTrackEuros] = useState(!!goal?.euro);
  const [target, setTarget] = useState(goal?.euro ? String(goal.euro.target / 100) : '');
  const [amount, setAmount] = useState(goal?.euro ? String(goal.euro.current / 100) : '');
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const habits = personalGoalHabits(state.items);

  async function save(title: string, linkedHabits: string[]) {
    const targetCents = title && trackEuros ? parseEuroAmount(target) : null;
    const current = amount.trim() ? parseEuroAmount(amount) : 0;
    if (title && trackEuros && (!targetCents || current === null)) {
      setError('Enter a target above €0 and a valid amount, using up to two decimal places.');
      return;
    }
    const euro = targetCents && current !== null ? { target: targetCents, current } : undefined;
    if (await act(next => savePersonalGoal(next, title, linkedHabits, euro))) {
      if (router.canGoBack()) router.back();
      else router.replace('/goals');
    }
  }

  return <View style={{ gap: 22 }}>
    <Field label="What are you working toward?" placeholder="Run my first 5K"
      value={name} onChangeText={setName} maxLength={PERSONAL_GOAL_MAX_LENGTH} editable={!busy} />
    <View style={{ gap: 10 }}>
      <Heading>Link habits</Heading>
      <Copy small>{habits.length ? 'Select the habits that help you reach this goal.' : 'Create a habit in Plan, then return here to link it.'}</Copy>
      {habits.length > 0 && <View style={styles.row}>
        {habits.map(habit => <Button key={habit.id} quiet style={{ minHeight: 48, maxWidth: '100%' }}
          selected={selected.includes(habit.id)} disabled={busy}
          onPress={() => setSelected(ids => ids.includes(habit.id) ? ids.filter(id => id !== habit.id) : [...ids, habit.id])}>
          {habit.title}
        </Button>)}
      </View>}
    </View>
    <Divider tight />
    <View style={{ gap: 10 }}>
      <Button quiet style={{ alignSelf: 'flex-start', minHeight: 48 }} disabled={busy} onPress={() => {
        setTrackEuros(value => !value);
        setError('');
      }}>{trackEuros ? 'Remove euro target' : 'Add a euro target'}</Button>
      {trackEuros && <>
        <Copy small>Enter your real euro amounts manually.</Copy>
        <Field label="Target (€)" value={target} onChangeText={value => { setTarget(value); setError(''); }} keyboardType="decimal-pad" maxLength={12} editable={!busy} error={error} />
        <Field label="Amount so far (€)" value={amount} onChangeText={value => { setAmount(value); setError(''); }}
          keyboardType="decimal-pad" maxLength={12} editable={!busy} />
      </>}
    </View>
    <Button disabled={busy || removing || !name.trim()} onPress={() => void save(name.trim(), selected)}>Save goal</Button>
    {goal && (removing
      ? <Confirm title="Remove personal goal?" action="Remove goal" onConfirm={() => { if (!busy) void save('', []); }} onCancel={() => setRemoving(false)}>
        This removes the goal and any amount you entered.
      </Confirm>
      : <Button quiet style={{ minHeight: 48 }} disabled={busy} onPress={() => setRemoving(true)}>Remove goal</Button>)}
  </View>;
}

export default function PersonalStockGoal() {
  const { state } = useStore();
  return <Screen title={state?.personalGoal ? 'Edit goal' : 'Set a goal'} back backFallback="/goals" showAccount={false}>
    {state && <GoalEditor state={state} />}
  </Screen>;
}
