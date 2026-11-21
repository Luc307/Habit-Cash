import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Button, Divider, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { useStore } from '../../data/store';
import { categoryStyle, categoryChoices } from '../../domain/categories';
import { sortActionItems } from '../../domain/item-order';
import { taskExpired } from '../../domain/model';

export default function Habits() {
  const { colors, styles } = useTheme();
  const { state, now, act } = useStore();
  if (!state) return <Screen title="Plan" />;
  const p = state.preferences, choices = categoryChoices(state.categories);
  const filter = p.category === 'all' ? 'all' : choices.some(c => c.id === p.category) ? p.category : categoryStyle(state.categories.find(c => c.id === p.category)).id;
  const items = state.items.filter(i => !i.deleted && !taskExpired(state, i, now) && !i.versions.at(-1)!.archived && (i.kind === 'quit' ? p.quits !== false : i.kind === 'habit' ? p.habits : p.tasks) && (filter === 'all' || categoryStyle(state.categories.find(c => c.id === i.versions.at(-1)!.category)).id === filter));
  return <Screen title="Plan"><Divider />
    <View style={{ gap: 24 }}><View style={styles.row}><Button style={{ flex: 1 }} selected={p.tasks} onPress={() => { void act(s => { if (s.preferences.habits || s.preferences.quits !== false || !s.preferences.tasks) s.preferences.tasks = !s.preferences.tasks; }); }}>Tasks</Button><Button style={{ flex: 1 }} selected={p.habits} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.quits !== false || !s.preferences.habits) s.preferences.habits = !s.preferences.habits; }); }}>Habits</Button><Button style={{ flex: 1 }} selected={p.quits !== false} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.habits || s.preferences.quits === false) s.preferences.quits = s.preferences.quits === false; }); }}>Quit</Button></View>
    <ScrollView horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 12, paddingVertical: 2 }}><Button quiet style={{ paddingHorizontal: 12, flexShrink: 0 }} selected={filter === 'all'} onPress={() => { void act(s => { s.preferences.category = 'all'; }); }}>All</Button>{choices.map(c => <Button key={c.id} quiet style={{ paddingHorizontal: 12, flexShrink: 0 }} selected={filter === c.id} onPress={() => { void act(s => { s.preferences.category = c.id; }); }}>{c.name}</Button>)}</ScrollView>
    <Divider tight />
    <View style={styles.row}>
      <Button style={{ flex: 1, backgroundColor: colors.highlight, borderColor: colors.highlight, alignItems: 'center' }} textColor={colors.background} onPress={() => router.push('/editor')}>Create</Button>
      <Button quiet onPress={() => router.push('/categories')}>Categories</Button>
    </View></View>
    <Divider tight />
    <View style={{ gap: 12 }}>{sortActionItems(items, state, now).map(item => <ActionCard key={item.id} item={item} />)}</View>
  </Screen>;
}
