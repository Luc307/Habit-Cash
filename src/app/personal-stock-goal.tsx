import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Confirm, Copy, Field, FieldError, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import type { State } from '../domain/model';
import { PERSONAL_GOAL_MAX_LENGTH, parseEuroAmount, personalGoalHabits, savePersonalGoal } from '../domain/personal-stock-goal';

function GoalEditor({ state }: { state: State }) {
  const { busy, act } = useStore();
  const { styles } = useTheme();
  const [name, setName] = useState(state.personalGoal?.title ?? '');
  const [selected, setSelected] = useState(state.personalGoal?.habits ?? []);
  const [target, setTarget] = useState(state.personalGoal?.euro ? String(state.personalGoal.euro.target / 100) : '');
  const [amount, setAmount] = useState(state.personalGoal?.euro ? String(state.personalGoal.euro.current / 100) : '');
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(false);
  const habits = personalGoalHabits(state.items);

  async function save(title: string, linkedHabits: string[]) {
    const targetCents = parseEuroAmount(target);
    const current = amount.trim() ? parseEuroAmount(amount) : 0;
    const hasEuro = !!(target.trim() || amount.trim());
    if (title && hasEuro && (!targetCents || current === null)) {
      setError('Enter a target above €0 and a valid amount, using up to two decimal places.');
      return;
    }
    const euro = title && targetCents && current !== null ? { target: targetCents, current } : undefined;
    if (await act(next => savePersonalGoal(next, title, linkedHabits, euro))) {
      if (router.canGoBack()) router.back();
      else router.replace('/goals');
    }
  }

  return <View style={{ gap: 18 }}>
    <Field label="What are you working toward?" placeholder="Earn €1,000 or run my first 5K"
      value={name} onChangeText={setName} maxLength={PERSONAL_GOAL_MAX_LENGTH} editable={!busy} />
    <Field label="Euro target (optional)" value={target} onChangeText={value => { setTarget(value); setError(''); }} keyboardType="decimal-pad" maxLength={12} editable={!busy} />
    {(target.trim() || amount.trim()) ? <Field label="Amount so far (€)" value={amount} onChangeText={value => { setAmount(value); setError(''); }}
      keyboardType="decimal-pad" maxLength={12} editable={!busy} /> : null}
    {habits.length > 0 ? <View style={{ gap: 10 }}>
      <Copy>Link habits that help you reach this goal.</Copy>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        {habits.map(habit => <Button key={habit.id} quiet
          selected={selected.includes(habit.id)} disabled={busy}
          onPress={() => setSelected(ids => ids.includes(habit.id) ? ids.filter(id => id !== habit.id) : [...ids, habit.id])}>
          {habit.title}
        </Button>)}
      </View>
    </View> : <Copy small>Create a habit in Plan to link it here.</Copy>}
    <FieldError>{error}</FieldError>
    <Button disabled={busy || !name.trim()} onPress={() => void save(name, selected)}>Save goal</Button>
    {state.personalGoal && (removing
      ? <Confirm title="Remove personal goal?" action="Remove goal" onConfirm={() => save('', [])} onCancel={() => setRemoving(false)}>
        This removes the goal and any amount you entered.
      </Confirm>
      : <Button quiet disabled={busy} onPress={() => setRemoving(true)}>Remove goal</Button>)}
  </View>;
}

export default function PersonalStockGoal() {
  const { state } = useStore();
  return <Screen title="Personal goal" back backFallback="/goals" showAccount={false}>
    {state && <GoalEditor state={state} />}
  </Screen>;
}
