import { router } from 'expo-router';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Button, CreateButton, Divider, Screen, useTheme } from '../../components/ui';
import { ActionCard } from '../../components/action-card';
import { excludeTabSwipe } from '../../components/swipe-pager';
import { useStore } from '../../data/store';
import { categoryStyle, categoryChoices } from '../../domain/categories';
import { sortActionItems } from '../../domain/item-order';
import { taskExpired } from '../../domain/model';

export default function Habits() {
  const { colors, styles } = useTheme();
  const { width } = useWindowDimensions();
  const { state, now, act } = useStore();
  const compactFilters = width < 375;
  if (!state) return <Screen title="Plan" />;
  const p = state.preferences, choices = categoryChoices(state.categories);
  const filter = p.category === 'all' ? 'all' : choices.some(c => c.id === p.category) ? p.category : categoryStyle(state.categories.find(c => c.id === p.category)).id;
  const items = state.items.filter(i => !i.deleted && !taskExpired(state, i, now) && !i.versions.at(-1)!.archived && (i.kind === 'quit' ? p.quits !== false : i.kind === 'habit' ? p.habits : p.tasks) && (filter === 'all' || categoryStyle(state.categories.find(c => c.id === i.versions.at(-1)!.category)).id === filter));
  return <Screen title="Plan">
    <View style={{ gap: 24 }}><View style={styles.row}><Button style={{ flex: 1 }} selected={p.tasks} onPress={() => { void act(s => { if (s.preferences.habits || s.preferences.quits !== false || !s.preferences.tasks) s.preferences.tasks = !s.preferences.tasks; }); }}>Tasks</Button><Button style={{ flex: 1 }} selected={p.habits} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.quits !== false || !s.preferences.habits) s.preferences.habits = !s.preferences.habits; }); }}>Habits</Button><Button style={{ flex: 1 }} selected={p.quits !== false} onPress={() => { void act(s => { if (s.preferences.tasks || s.preferences.habits || s.preferences.quits === false) s.preferences.quits = s.preferences.quits === false; }); }}>Quit</Button></View>
    <ScrollView horizontal nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} onTouchStart={excludeTabSwipe}
      style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
      {[{ id: 'all', name: 'All' }, ...choices].map(({ id, name }) => <Button key={id} quiet
        style={{ minWidth: id === 'all' ? (compactFilters ? 48 : 60) : (compactFilters ? 78 : 92), paddingHorizontal: compactFilters ? 12 : 17, flexShrink: 0 }}
        solid={filter === id ? { background: colors.selected, text: colors.accent } : { background: colors.controlSurface, text: colors.text }}
        selected={filter === id} onPress={() => { void act(s => { s.preferences.category = id; }); }}>{name}</Button>)}
    </ScrollView>
    <Divider tight />
    <CreateButton onPress={() => router.push('/editor')} /></View>
    <Divider tight />
    <View style={{ gap: 12 }}>{sortActionItems(items, state, now).map(item => <ActionCard key={item.id} item={item} />)}</View>
  </Screen>;
}
