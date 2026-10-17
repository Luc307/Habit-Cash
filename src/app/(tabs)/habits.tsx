import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Copy, Divider, Empty, Icon, Screen, styles } from '../../components/ui';
import { useStore } from '../../data/store';
import { dateAt, done, dueAt } from '../../domain/model';

export default function Habits() {
  const { state, now, act } = useStore();
  if (!state) return <Screen title="Habits" />;
  const p = state.preferences, today = dateAt(now, state.zone);
  const items = state.items.filter(i => (i.kind === 'habit' ? p.habits : p.tasks) && (p.category === 'all' || i.versions.at(-1)!.category === p.category));
  return <Screen title="Habits"><Divider /><Button selected={false} onPress={() => router.push('/editor')}>Create +</Button>
    <View style={{ marginTop: 32, gap: 14 }}><View style={styles.row}><Button style={{ flex: 1 }} selected={p.tasks} onPress={() => { void act(s => { if (s.preferences.habits || !s.preferences.tasks) s.preferences.tasks = !s.preferences.tasks; }); }}>Tasks</Button><Button style={{ flex: 1 }} selected={p.habits} onPress={() => { void act(s => { if (s.preferences.tasks || !s.preferences.habits) s.preferences.habits = !s.preferences.habits; }); }}>Habits</Button></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}><Button quiet selected={p.category === 'all'} onPress={() => { void act(s => { s.preferences.category = 'all'; }); }}>All</Button>{state.categories.map(c => <Button key={c.id} quiet selected={p.category === c.id} onPress={() => { void act(s => { s.preferences.category = c.id; }); }}>{c.name}</Button>)}</ScrollView>
    </View>
    {items.map(item => { const v = item.versions.at(-1)!, due = dueAt(item, '9999-12-31'); return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Edit ${item.title}`} onPress={() => router.push({ pathname: '/editor', params: { id: item.id } })} style={({ pressed }) => [styles.tile, { paddingVertical: 20, flexDirection: 'row', alignItems: 'center', gap: 16, opacity: pressed ? .65 : 1 }]}><View style={{ flex: 1, gap: 8 }}><Text style={styles.subheading}>{item.title}</Text><Copy small>{state.categories.find(c => c.id === v.category)?.name} · {v.archived ? 'Archived' : done(state, item, today) ? 'Completed' : item.kind === 'task' ? due ? `Due ${due}` : 'One-time task' : v.days.length === 7 ? 'Every day' : v.days.map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}</Copy></View><Icon name="Chevron" /></Pressable>; })}
    {!items.length && <Empty title="Room for your next move.">Create a habit or task, or change your filters.</Empty>}
    <Button quiet onPress={() => router.push('/categories')}>Manage categories</Button><Divider /><Button quiet onPress={() => router.push('/settings')}>Settings</Button><Copy small>Your actions. Your pace. On this device.</Copy>
  </Screen>;
}
