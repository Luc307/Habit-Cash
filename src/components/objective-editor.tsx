import { router } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Easing, Pressable, Text, View, type ScrollView } from 'react-native';
import { Button, Copy, Divider, Field, FieldError, Screen, useTheme } from './ui';
import { EditorActions } from './editor-actions';
import { CategoryIcon } from './action-card';
import { DatePicker } from './date-picker';
import { useReducedMotion } from './motion';
import { categoryChoices, categoryStyle } from '../domain/categories';
import { useStore } from '../data/store';
import { boundaryFor, dateAt, deleteItem, dueAt, saveItem, type Item } from '../domain/model';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const scrollEasing = Easing.out(Easing.exp);
const kinds = { habit: 'Habit', task: 'Task', quit: 'Quit' } as const;
const stakes = [
  { name: 'Easy', percent: 5 },
  { name: 'Medium', percent: 12 },
  { name: 'Hard', percent: 20 },
];

export function ObjectiveEditor({ item }: { item?: Item }) {
  const { colors, styles } = useTheme();
  const { state, now, busy, act } = useStore();
  const reducedMotion = useReducedMotion();
  const saving = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const viewport = useRef<View>(null);
  const nameAnchor = useRef<View>(null);
  const scheduleAnchor = useRef<View>(null);
  const offset = useRef(0);
  const onScrollOffsetChange = useCallback((value: number) => { offset.current = value; }, []);
  const initial = item?.versions.at(-1);
  const [title, setTitle] = useState(item?.title ?? '');
  const [kind, setKind] = useState<Item['kind']>(item?.kind ?? 'habit');
  const [category, setCategory] = useState(initial?.category ?? 'mind');
  const [days, setDays] = useState(initial?.days ?? everyDay);
  const [due, setDue] = useState(item ? dueAt(item, '9999-12-31') ?? '' : state ? dateAt(now, state.zone, boundaryFor(state)) : '');
  const [reward, setReward] = useState(initial?.reward ?? 5);
  const [penalty, setPenalty] = useState(initial?.penalty ?? 5);
  const [quitDays, setQuitDays] = useState(String(initial?.quitDays ?? 7));
  const [quitReward, setQuitReward] = useState(initial?.reward ?? 10);
  const [attempted, setAttempted] = useState(false);
  const [errorScroll, setErrorScroll] = useState<{ field: 'name' | 'schedule' } | null>(null);
  useLayoutEffect(() => {
    if (!errorScroll) return;
    const anchor = errorScroll.field === 'name' ? nameAnchor.current : scheduleAnchor.current;
    const scroller = scroll.current;
    if (!anchor || !scroller) return;

    let cancelled = false;
    let frame = requestAnimationFrame(() => {
      viewport.current?.measureInWindow((_x, top) => {
        anchor.measureInWindow((_x, fieldTop) => {
          if (cancelled) return;
          const from = offset.current;
          const target = Math.max(0, from + fieldTop - top - 12);
          if (reducedMotion) {
            scroller.scrollTo({ y: target, animated: false });
            return;
          }

          const start = Date.now();
          const step = () => {
            const progress = Math.min(1, (Date.now() - start) / 240);
            const y = progress === 1 ? target : from + (target - from) * scrollEasing(progress);
            scroller.scrollTo({ y, animated: false });
            if (progress < 1) frame = requestAnimationFrame(step);
          };
          frame = requestAnimationFrame(step);
        });
      });
    });
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [errorScroll, reducedMotion]);
  if (!state) return <Screen title="Create" back />;
  const today = dateAt(now, state.zone, boundaryFor(state));
  const leave = () => router.canGoBack() ? router.back() : router.replace('/habits');
  const nameError = !title.trim() ? 'Enter a name.' : '';
  const daysError = kind === 'habit' && !days.length ? 'Choose at least one day.' : '';
  const durationError = kind === 'quit' && (!/^[0-9]{1,3}$/.test(quitDays) || Number(quitDays) < 1 || Number(quitDays) > 365) ? 'Enter a whole number from 1 to 365.' : '';
  const nameInput = { placeholder: 'Read 5 pages', value: title, onChangeText: setTitle, maxLength: 80, autoCapitalize: 'sentences' as const };
  const name = <Field label="Name" {...nameInput} placeholder={kind === 'quit' ? 'Smoking' : nameInput.placeholder} error={attempted ? nameError : ''} />;
  const categoryField = <View style={{ gap: 12 }}>
    <Text style={styles.subheading}>Category</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {categoryChoices(state.categories).map(choice => {
        const selected = categoryStyle(state.categories.find(value => value.id === category)).id === choice.id;
        return <Pressable key={choice.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setCategory(choice.categoryId)}
          style={({ pressed }) => [styles.control, {
            width: '48%', flexGrow: 1, minHeight: 92, padding: 14, borderWidth: 1, borderRadius: 16,
            borderColor: selected ? colors.mint : colors.controlBorder, backgroundColor: selected ? colors.selected : colors.surface,
            alignItems: 'flex-start', gap: 6, opacity: pressed ? .65 : 1,
          }]}>
          <CategoryIcon categoryId={choice.categoryId} />
          <Text style={styles.buttonText}>{choice.name}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
  const type = <View style={styles.row}>{(Object.keys(kinds) as Item['kind'][]).map(value =>
    <Button key={value} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 8 }} selected={kind === value} onPress={() => setKind(value)}>{kinds[value]}</Button>
  )}</View>;
  const schedule = kind === 'task' ? <DatePicker value={due} today={today} onChange={setDue} /> : kind === 'quit'
    ? <Field label="Duration in days (1–365)" labelStyle={styles.subheading} value={quitDays} onChangeText={setQuitDays} keyboardType="number-pad" maxLength={3} error={attempted ? durationError : ''} />
    : <View style={{ gap: 12 }}>
      <Text style={styles.subheading}>On these days</Text>
      {attempted && <FieldError>{daysError}</FieldError>}
      <View style={{ flexDirection: 'row', gap: 4 }}>{weekdays.map((day, index) => {
        const value = (index + 1) % 7;
        const selected = days.includes(value);
        return <Button key={day} label={day} selected={selected} onPress={() => setDays(selected ? days.filter(saved => saved !== value) : [...days, value])}
          style={{ flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 0, alignItems: 'center' }}>{day[0]}</Button>;
      })}</View>
    </View>;
  const quit = kind === 'quit';
  const customQuitStake = quit && !stakes.some(({ percent }) => percent === penalty && percent * 2 === quitReward);
  const stock = <View style={{ gap: 12 }}>
    {quit && <Copy small>Check the box when you relapse. This applies the penalty and resets your clean days. Reach your clean-day goal to earn the reward.</Copy>}
    <Text style={styles.subheading}>{quit ? 'Penalty / Reward' : 'Reward'}</Text>
    <View style={{ flexDirection: 'row', gap: 8 }}>{stakes.map(({ name, percent }) => {
      const value = quit ? `−${percent}% / +${percent * 2}%` : `+${percent}%`;
      return <Button key={name} label={`${name}: ${value}`} selected={quit ? penalty === percent && quitReward === percent * 2 : reward === percent}
        style={{ flex: 1, minWidth: 0, paddingHorizontal: 4, alignItems: 'center' }} onPress={() => {
          if (quit) { setPenalty(percent); setQuitReward(percent * 2); }
          else setReward(percent);
        }}>
        <Text style={{ color: colors.text, textAlign: 'center', fontSize: 14 }}>{name}{'\n'}{value}</Text>
      </Button>;
    })}</View>
    {customQuitStake && <Copy small>Current: −{penalty}% / +{quitReward}%. Choose an option to change it.</Copy>}
  </View>;
  const save = async () => {
    if (saving.current) return;
    setAttempted(true);
    if (nameError || daysError || durationError) {
      setErrorScroll({ field: nameError ? 'name' : 'schedule' });
      return;
    }
    setErrorScroll(null);
    saving.current = true;
    const saved = await act((s, at) => {
      saveItem(s, { id: item?.id, title, kind, category, days: quit ? everyDay : days, due: kind === 'task' ? due || null : null, reward: kind === 'quit' ? quitReward : reward, ...(kind === 'quit' ? { quitDays: Number(quitDays), penalty } : {}) }, at);
      if (kind === 'quit') s.preferences.quits = true;
      else if (kind === 'habit') s.preferences.habits = true;
      else s.preferences.tasks = true;
      s.preferences.category = 'all';
    });
    saving.current = false;
    if (saved) leave();
  };
  return <Screen back title={item ? 'Edit' : 'Create'} scrollRef={scroll} viewportRef={viewport}
    onScrollOffsetChange={onScrollOffsetChange}>
    <View ref={nameAnchor} collapsable={false}>{name}</View>
    {categoryField}<Divider />{type}
    <View ref={scheduleAnchor} collapsable={false}>{schedule}</View>
    {stock}
    <EditorActions busy={busy} saveLabel={item ? 'Save' : 'Create'} onSave={save}
      onDelete={item ? async () => { if (await act((s, at) => deleteItem(s, item.id, at))) leave(); } : undefined} />
  </Screen>;
}
