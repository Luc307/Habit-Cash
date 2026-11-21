import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Copy, Field, Screen, useTheme } from '../components/ui';
import { useStore } from '../data/store';
import type { State } from '../domain/model';
import { PERSONAL_GOAL_MAX_LENGTH, personalGoalHabits, savePersonalGoal } from '../domain/personal-stock-goal';

function GoalEditor({ state }: { state: State }) {
  const { busy, act } = useStore();
  const { styles } = useTheme();
  const [name, setName] = useState(state.personalGoal?.title ?? '');
  const [selected, setSelected] = useState(state.personalGoal?.habits ?? []);
  const habits = personalGoalHabits(state.items);

  async function save(title: string, linkedHabits: string[]) {
    if (await act(next => savePersonalGoal(next, title, linkedHabits))) {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
  }

  return <View style={{ gap: 18 }}>
    <Field label="What are you working toward?" placeholder="Run my first 5K"
      value={name} onChangeText={setName} maxLength={PERSONAL_GOAL_MAX_LENGTH} editable={!busy} />
    {habits.length > 0 && <View style={{ gap: 10 }}>
      <Copy>Link habits (optional)</Copy>
      <View style={styles.row}>
        {habits.map(habit => <Button key={habit.id} quiet
          selected={selected.includes(habit.id)} disabled={busy}
          onPress={() => setSelected(ids => ids.includes(habit.id) ? ids.filter(id => id !== habit.id) : [...ids, habit.id])}>
          {habit.title}
        </Button>)}
      </View>
    </View>}
    <Button disabled={busy || !name.trim()} onPress={() => void save(name, selected)}>Save goal</Button>
    {state.personalGoal && <Button quiet disabled={busy} onPress={() => void save('', [])}>Remove goal</Button>}
  </View>;
}

export default function PersonalStockGoal() {
  const { state } = useStore();
  return <Screen title="Personal goal" back showAccount={false}>
    {state && <GoalEditor state={state} />}
  </Screen>;
}
