import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Copy, Divider, Field, Icon, Screen, useTheme } from '../components/ui';
import { categoryChoices, categoryStyle, CATEGORY_COLORS } from '../domain/categories';
import { useStore } from '../data/store';
import { dateAt, deleteItem, dueAt, saveItem, type Item } from '../domain/model';

export default function Editor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useStore();
  if (!state) return <Screen title="Create" back compact />;
  const item = state.items.find(i => i.id === id && !i.deleted);
  if (id && !item) return <Screen back compact title="Not found"><Copy>This action no longer exists.</Copy></Screen>;
  return <EditorForm key={id ?? 'new'} item={item} />;
}
function EditorForm({ item }: { item?: Item }) {
  const { colors, styles } = useTheme();
  const { state, now, busy, act } = useStore();
  const initial = item?.versions.at(-1);
  const [title, setTitle] = useState(item?.title ?? '');
  const [kind, setKind] = useState<Item['kind']>(item?.kind ?? 'habit');
  const [category, setCategory] = useState(initial?.category ?? 'mind');
  const [days, setDays] = useState(initial?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [due, setDue] = useState(item ? dueAt(item, '9999-12-31') ?? '' : '');
  const [reward, setReward] = useState(initial?.reward ?? 5);
  const [penalty, setPenalty] = useState(initial?.penalty ?? 5);
  const [quitDays, setQuitDays] = useState(String(initial?.quitDays ?? 7));
  const [quitReward, setQuitReward] = useState(initial?.reward ?? 10);
  const [color, setColor] = useState(initial?.color ?? categoryStyle(state?.categories.find(c => c.id === category)).color);
  if (!state) return <Screen title="Create" back compact />;
  const today = dateAt(now, state.zone);
  const leave = () => router.canGoBack() ? router.back() : router.replace('/habits');
  return <Screen back compact title={item ? 'Edit' : 'Create'}>
    <Field label="Name" placeholder={kind === 'quit' ? 'Smoking' : 'Read 5 pages'} placeholderTextColor={colors.secondary} value={title} onChangeText={setTitle} maxLength={80} autoCapitalize="sentences" />
    <Divider /><Text style={styles.subheading}>Category</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{categoryChoices(state.categories).map(c => {
      const selected = categoryStyle(state.categories.find(v => v.id === category)).id === c.id;
      return <Pressable key={c.id} accessibilityRole="button" aria-pressed={selected} accessibilityState={{ selected }} onPress={() => setCategory(c.categoryId)} style={({ pressed }) => ({ width: '48%', flexGrow: 1, minHeight: 100, padding: 16, borderWidth: 1, borderRadius: 16, borderColor: selected ? colors.mint : colors.divider, backgroundColor: selected ? colors.selected : colors.surface, flexDirection: 'column', alignItems: 'flex-start', gap: 6, opacity: pressed ? .65 : 1 })}><Icon name={c.icon} size={26} color={selected ? colors.accent : colors.secondary} /><Text style={{ fontSize: 16, fontWeight: '600', color: colors.text, flexShrink: 1 }}>{c.name}</Text></Pressable>;
    })}</View>
    <Divider /><View style={styles.row}><Button style={{ flex: 1 }} selected={kind === 'habit'} onPress={() => setKind('habit')}>Habit</Button><Button style={{ flex: 1 }} selected={kind === 'task'} onPress={() => setKind('task')}>Task</Button><Button style={{ flex: 1 }} selected={kind === 'quit'} onPress={() => setKind('quit')}>Quit</Button></View>
    {kind === 'habit' ? <View style={{ gap: 12 }}><Text style={styles.subheading}>On these days</Text><View style={{ flexDirection: 'row', gap: 4 }}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, index) => { const i = (index + 1) % 7; return <Button key={day} style={{ flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 0, alignItems: 'center' }} label={day} selected={days.includes(i)} onPress={() => setDays(days.includes(i) ? days.filter(v => v !== i) : [...days, i])}>{day[0]}</Button>; })}</View></View> : kind === 'task' ? <Field label="Date (YYYY-MM-DD)" labelStyle={styles.subheading} placeholder={today} value={due} onChangeText={setDue} autoCapitalize="none" maxLength={10} /> : null}
    {kind === 'quit' && <View style={{ gap: 12 }}><Copy small>Only check the box when you relapse. Each recorded day applies the penalty and resets clean days. Unchecked completed days count as clean. Stay clean for the set duration and gain your set reward.</Copy><Field label="Duration in days (1–365)" labelStyle={styles.subheading} value={quitDays} onChangeText={setQuitDays} keyboardType="number-pad" maxLength={3} /><Text style={styles.subheading}>Penalty / Reward</Text><View style={{ flexDirection: 'row', gap: 8 }}>{[{ name: 'Easy', penalty: 5, reward: 10 }, { name: 'Mid', penalty: 12, reward: 24 }, { name: 'Hard', penalty: 20, reward: 40 }].map(level => <Button key={level.name} label={`${level.name}: -${level.penalty}% | +${level.reward}%`} selected={penalty === level.penalty && quitReward === level.reward} style={{ flex: 1, minWidth: 0, paddingHorizontal: 4, alignItems: 'center' }} onPress={() => { setPenalty(level.penalty); setQuitReward(level.reward); }}><Text numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 13 }}>{level.name}{'\n'}-{level.penalty}% | +{level.reward}%</Text></Button>)}</View>{![[5, 10], [12, 24], [20, 40]].some(([loss, gain]) => penalty === loss && quitReward === gain) && <Copy small>Current: -{penalty}% | +{quitReward}%. Choose a box to change it.</Copy>}</View>}
    {kind !== 'quit' && <><Divider /><Text style={styles.subheading}>Reward</Text><View style={{ flexDirection: 'row', gap: 8 }}>{([{ name: 'Easy', value: 5 }, { name: 'Medium', value: 12 }, { name: 'Hard', value: 20 }]).map(level => <Button key={level.name} selected={reward === level.value} style={{ flex: 1, paddingHorizontal: 8, alignItems: 'center' }} onPress={() => setReward(level.value)}><Text>{level.name}{'\n'}+{level.value}%</Text></Button>)}</View></>}
    <Divider /><Text style={styles.subheading}>Color</Text><View style={{ flexDirection: 'row', gap: 6 }}>{CATEGORY_COLORS.map(tint => <Pressable key={tint} accessibilityRole="radio" accessibilityLabel={`Color ${tint}`} aria-checked={color === tint} accessibilityState={{ checked: color === tint }} onPress={() => setColor(tint)} style={{ flex: 1, minHeight: 48, borderRadius: 8, backgroundColor: `${tint}30`, borderWidth: 1, borderColor: color === tint ? tint : colors.divider, alignItems: 'center', justifyContent: 'center' }}>{color === tint ? <Icon name="Check" color={colors.text} /> : <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: tint }} />}</Pressable>)}</View>
    <Divider /><View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}><Button style={{ flex: 1, alignItems: 'center' }} disabled={busy || !title.trim() || (kind === 'habit' && !days.length) || (kind === 'quit' && !quitDays.trim())} onPress={async () => { if (await act((s, at) => { saveItem(s, { id: item?.id, title, kind, category, days: kind === 'quit' ? [0, 1, 2, 3, 4, 5, 6] : days, ...(kind === 'quit' ? { quitDays: Number(quitDays), penalty } : {}), due: kind === 'task' ? due.trim() || null : null, reward: kind === 'quit' ? quitReward : reward, color }, at); if (kind === 'quit') s.preferences.quits = true; else if (kind === 'habit') s.preferences.habits = true; else s.preferences.tasks = true; s.preferences.category = 'all'; })) leave(); }}>{item ? 'Save' : 'Create'}</Button>
    {item && <Button textColor={colors.danger} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider }} disabled={busy} onPress={async () => { if (await act((s, at) => deleteItem(s, item.id, at))) leave(); }}>Delete</Button>}</View>
  </Screen>;
}
