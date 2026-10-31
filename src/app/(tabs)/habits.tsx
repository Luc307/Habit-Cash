import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { Button, Divider, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { useStore } from '../../data/store';
import { categoryStyle, categoryChoices } from '../../domain/categories';
import { sortActionItems } from '../../domain/item-order';

export default function Habits() {
  const { styles } = useTheme();
  const { state, now, act } = useStore();
  if (!state) return <Screen title="Habits" />;
  const p = state.preferences, choices = categoryChoices(state.categories);
  const filter = p.category === 'all' ? 'all' : choices.some(c => c.id === p.category) ? p.category : categoryStyle(state.categories.find(c => c.id === p.category)).id;
  const items = state.items.filter(i => !i.deleted && !i.versions.at(-1)!.archived && (i.kind === 'quit' ? p.quits !== false : i.kind === 'habit' ? p.habits : p.tasks) && (filter === 'all' || categoryStyle(state.categories.find(c => c.id === i.versions.at(-1)!.category)).id === filter));
  return <Screen title="Habits"><Divider />
    <View style={styles.row}><Button style={{ flex: 1 }} selected={p.tasks} onPress={() => { void act(s => { if (s.preferences.habits || s.preferences.quits !== false || !s.preferences.tasks) s.preferences.tasks = !s.preferences.tasks; }); }}>Tasks</Button><Button style={{ flex: 1 }} selected={p.habits} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.quits !== false || !s.preferences.habits) s.preferences.habits = !s.preferences.habits; }); }}>Habits</Button><Button style={{ flex: 1 }} selected={p.quits !== false} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.habits || s.preferences.quits === false) s.preferences.quits = s.preferences.quits === false; }); }}>Quit</Button></View>
    <ScrollView horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 12, paddingVertical: 2 }}><Button quiet style={{ paddingHorizontal: 12, flexShrink: 0 }} selected={filter === 'all'} onPress={() => { void act(s => { s.preferences.category = 'all'; }); }}>All</Button>{choices.map(c => <Button key={c.id} quiet style={{ paddingHorizontal: 12, flexShrink: 0 }} selected={filter === c.id} onPress={() => { void act(s => { s.preferences.category = c.id; }); }}>{c.name}</Button>)}</ScrollView>
    {sortActionItems(items, state, now).map(item => <ActionCard key={item.id} item={item} />)}
    <Divider /><Button onPress={() => router.push('/editor')}><Text style={{ fontSize: 21 }}>Create</Text></Button>
  </Screen>;
}
