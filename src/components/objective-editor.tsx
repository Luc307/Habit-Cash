import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Copy, Divider, Field, Screen, useTheme } from './ui';
import { CategoryIcon } from './action-card';
import { DatePicker } from './date-picker';
import { categoryChoices, categoryStyle } from '../domain/categories';
import { recordAnalytics, useAnalyticsPreference } from '../data/analytics';
import { useStore } from '../data/store';
import { boundaryFor, dateAt, deleteItem, dueAt, saveItem, type Item, type State } from '../domain/model';

const steps = ['Name', 'Objective type', 'Category', 'Schedule', 'Stock impact'] as const;
const analyticsSteps = ['objective_step_name', 'objective_step_type', 'objective_step_category', 'objective_step_schedule', 'objective_step_impact'] as const;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const kinds = { habit: 'Habit', task: 'Task', quit: 'Quit' } as const;
const stakes = [
  { name: 'Easy', percent: 5 },
  { name: 'Medium', percent: 12 },
  { name: 'Hard', percent: 20 },
];

export function ObjectiveEditor({ item, onFirstSave, onSaved, practice = false }: { item?: Item; onFirstSave?: (state: State) => void; onSaved?: () => void; practice?: boolean }) {
  const { colors, styles } = useTheme();
  const { state, now, busy, error, act } = useStore();
  const [step, setStep] = useState(0);
  const saving = useRef(false);
  const heading = useRef<Text>(null);
  const initial = item?.versions.at(-1);
  const [title, setTitle] = useState(item?.title ?? (onFirstSave ? 'Read 5 pages' : ''));
  const [kind, setKind] = useState<Item['kind']>(item?.kind ?? 'habit');
  const [category, setCategory] = useState(initial?.category ?? 'mind');
  const [days, setDays] = useState(initial?.days ?? everyDay);
  const [due, setDue] = useState(item ? dueAt(item, '9999-12-31') ?? '' : state ? dateAt(now, state.zone, boundaryFor(state)) : '');
  const [reward, setReward] = useState(initial?.reward ?? 5);
  const [penalty, setPenalty] = useState(initial?.penalty ?? 5);
  const [quitDays, setQuitDays] = useState(String(initial?.quitDays ?? 7));
  const [quitReward, setQuitReward] = useState(initial?.reward ?? 10);
  const guided = !!onFirstSave;
  const analytics = useAnalyticsPreference();
  const reportedSteps = useRef(new Set<number>());
  useEffect(() => {
    if (!guided || practice || analytics.status !== 'on' || reportedSteps.current.has(step)) return;
    reportedSteps.current.add(step);
    recordAnalytics(analyticsSteps[step]);
  }, [guided, practice, analytics.status, step]);
  const scheduleTitle = { habit: 'Choose your days', task: 'Set a due date', quit: 'Set a clean-day goal' }[kind];
  const stepTitle = step === 3 ? scheduleTitle : steps[step];
  useEffect(() => {
    if (!guided) return;
    if (Platform.OS === 'web') (heading.current as unknown as HTMLElement | null)?.focus();
    else AccessibilityInfo.announceForAccessibility(stepTitle);
  }, [guided, stepTitle]);

  if (!state) return <Screen title="Create" back compact />;
  const today = dateAt(now, state.zone, boundaryFor(state));
  const leave = () => router.canGoBack() ? router.back() : router.replace('/habits');
  const nameInput = { placeholder: 'Read 5 pages', value: title, onChangeText: setTitle, maxLength: 80, autoCapitalize: 'sentences' as const };
  const name = guided
    ? <TextInput accessibilityLabel="Name" placeholderTextColor={colors.secondary} selectionColor={colors.accent} style={styles.input} {...nameInput} />
    : <Field label="Name" {...nameInput} placeholder={kind === 'quit' ? 'Smoking' : nameInput.placeholder} />;
  const categoryField = <View style={{ gap: 12 }}>
    {!guided && <Text style={styles.subheading}>Category</Text>}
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
    ? <Field label="Duration in days (1–365)" labelStyle={styles.subheading} value={quitDays} onChangeText={setQuitDays} keyboardType="number-pad" maxLength={3} />
    : <View style={{ gap: 12 }}>
      {!guided && <Text style={styles.subheading}>On these days</Text>}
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
    {!guided && quit && <Copy small>Check the box when you relapse. This applies the penalty and resets your clean days. Reach your clean-day goal to earn the reward.</Copy>}
    {!guided && <Text style={styles.subheading}>{quit ? 'Penalty / Reward' : 'Reward'}</Text>}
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
  const validSchedule = kind === 'habit' ? days.length > 0 : !quit || /^[0-9]{1,3}$/.test(quitDays) && Number(quitDays) >= 1 && Number(quitDays) <= 365;
  const save = async () => {
    if (practice) { onSaved?.(); return; }
    if (saving.current) return;
    saving.current = true;
    const saved = await act((s, at) => {
      saveItem(s, { id: item?.id, title, kind, category, days: quit ? everyDay : days, due: kind === 'task' ? due || null : null, reward: kind === 'quit' ? quitReward : reward, ...(kind === 'quit' ? { quitDays: Number(quitDays), penalty } : {}) }, at);
      if (kind === 'quit') s.preferences.quits = true;
      else if (kind === 'habit') s.preferences.habits = true;
      else s.preferences.tasks = true;
      s.preferences.category = 'all';
      onFirstSave?.(s);
    });
    saving.current = false;
    if (saved) {
      if (onFirstSave) onSaved?.();
      else leave();
    }
  };
  if (onFirstSave) {
    const help = step === 1
      ? 'A habit repeats. A task happens once. A Quit objective tracks days without a behavior.'
      : step === 4
      ? kind === 'quit' ? 'Reach your clean-day goal to raise your fictional stock. Check the box only for a relapse. It lowers your stock and resets the count.' : 'Completing this objective earns the selected reward. Unfinished plans can lower your fictional stock.'
      : '';
    const last = step === steps.length - 1;
    return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
      <ScrollView key={step} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 22, padding: 24 }}>
        <Text ref={heading} accessibilityRole="header" tabIndex={Platform.OS === 'web' ? -1 : undefined}
          style={{ color: colors.text, fontSize: 38, letterSpacing: -1.1, fontWeight: '900', ...(Platform.OS === 'web' ? { outlineWidth: 0, outlineStyle: 'solid' as const } : {}) }}>{stepTitle}</Text>
        {[name, type, categoryField, schedule, stock][step]}
      </ScrollView>
      <View style={{ gap: 14, paddingHorizontal: 24, paddingBottom: 20 }}>
        {help ? <Copy small>{help}</Copy> : null}
        {practice && last && <Copy small>This example stays in the introduction.</Copy>}
        {!practice && error ? <Text accessibilityRole="alert" style={styles.text}>{error}</Text> : null}
        <Button disabled={(!practice && busy) || (step === 0 && !title.trim()) || (step === 3 && !validSchedule)} style={{ minHeight: 56, alignItems: 'center', backgroundColor: colors.accent, borderColor: colors.accent }} textColor={colors.background} onPress={() => {
          Keyboard.dismiss();
          if (last) { void save(); return; }
          setStep(step + 1);
        }}>{last ? practice ? 'Finish example' : 'Create objective' : 'Next'}</Button>
        <View accessible accessibilityLabel={`Step ${step + 1} of ${steps.length}`} style={{ flexDirection: 'row', gap: 6 }}>{steps.map((title, index) => <View key={title} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: index <= step ? colors.accent : colors.divider }} />)}</View>
      </View>
    </KeyboardAvoidingView>;
  }
  return <Screen back compact title={item ? 'Edit' : 'Create'}>
    {name}<Divider />{categoryField}<Divider />{type}{schedule}<Divider />{stock}
    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}><Button style={{ flex: 1, alignItems: 'center' }} disabled={busy || !title.trim() || !validSchedule} onPress={save}>{item ? 'Save' : 'Create'}</Button>
    {item && <Button textColor={colors.danger} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider }} disabled={busy} onPress={async () => { if (await act((s, at) => deleteItem(s, item.id, at))) leave(); }}>Delete</Button>}</View>
  </Screen>;
}
