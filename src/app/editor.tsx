import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Confirm, Copy, Divider, Field, Screen, styles } from '../components/ui';
import { useStore } from '../data/store';
import { archiveItem, complete, dateAt, done, dueAt, planFor, saveItem, type Item } from '../domain/model';

export default function Editor() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state } = useStore();
  if (!state) return <Screen title="Create" back />;
  const item = state.items.find(i => i.id === id);
  if (id && !item) return <Screen back title="Not found"><Copy>This action no longer exists.</Copy></Screen>;
  return <EditorForm key={id ?? 'new'} item={item} />;
}
function EditorForm({ item }: { item?: Item }) {
  const { state, now, busy, act } = useStore();
  const initial = item?.versions.at(-1);
  const [title, setTitle] = useState(item?.title ?? ''), [kind, setKind] = useState<Item['kind']>(item?.kind ?? 'habit'), [category, setCategory] = useState(initial?.category ?? 'mind'), [days, setDays] = useState(initial?.days ?? [0, 1, 2, 3, 4, 5, 6]), [due, setDue] = useState(item ? dueAt(item, '9999-12-31') ?? '' : ''), [confirm, setConfirm] = useState<'archive' | 'complete' | null>(null);
  if (!state) return <Screen title="Create" back />;
  const today = dateAt(now, state.zone), completed = item && done(state, item, today);
  const canComplete = item && !completed && (kind === 'task' || planFor(state, today).entries.some(e => e.item === item.id));
  return <Screen back title={item ? 'Edit action' : 'Create'}><Divider />
    {!item && <View style={styles.row}><Button selected={kind === 'habit'} onPress={() => setKind('habit')}>Habit</Button><Button selected={kind === 'task'} onPress={() => setKind('task')}>Task</Button></View>}
    <Field label="Action" placeholder="Read 5 pages" value={title} onChangeText={setTitle} autoCapitalize="sentences" /><Copy small>{title.trim().length}/80 characters</Copy>
    <Text style={styles.subheading}>Category</Text><View style={styles.row}>{state.categories.map(c => <Button key={c.id} selected={category === c.id} onPress={() => setCategory(c.id)}>{c.name}</Button>)}</View><Button quiet onPress={() => router.push('/categories')}>Manage categories</Button>
    {kind === 'habit' ? <><Text style={styles.subheading}>On these days</Text><View style={styles.row}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => <Button key={d} label={d} selected={days.includes(i)} onPress={() => setDays(days.includes(i) ? days.filter(v => v !== i) : [...days, i])}>{d}</Button>)}</View><Copy small>{state.runs.length ? 'Schedule and category changes begin tomorrow. Today’s plan stays.' : 'Your first setup applies today.'}</Copy></> : <><Field label="Due date (optional, YYYY-MM-DD)" placeholder={today} value={due} onChangeText={setDue} autoCapitalize="none" /><Button quiet onPress={() => setDue(today)}>Due today</Button><Copy small>Undated tasks live in your library. You can finish a task before its due date. After your first run starts, due date and category edits apply tomorrow.</Copy></>}
    <Button disabled={busy} selected onPress={async () => { if (await act((s, at) => saveItem(s, { id: item?.id, title, kind, category, days, due: due.trim() || null }, at))) { if (router.canGoBack()) router.back(); else router.replace('/habits'); } }}>Save action</Button>
    {completed && <Copy>Completed {completed.date}. View History for details and undo.</Copy>}
    {canComplete && <Button disabled={busy} onPress={() => setConfirm('complete')}>Complete action</Button>}
    {item && <Button quiet onPress={() => setConfirm('archive')}>{item.versions.at(-1)!.archived ? 'Restore action' : 'Archive action'}</Button>}
    {confirm && item && <Confirm title={confirm === 'archive' ? item.versions.at(-1)!.archived ? 'Restore action?' : 'Archive action?' : 'Track completion?'} action={confirm === 'archive' ? 'Confirm change' : 'Track completion'} onCancel={() => setConfirm(null)} onConfirm={async () => { if (await act((s, at) => { if (confirm === 'archive') archiveItem(s, item.id, at); else complete(s, item.id, at); })) { setConfirm(null); router.replace(confirm === 'archive' ? '/habits' : '/history'); } }}>{confirm === 'archive' ? 'Changes apply tomorrow. Today’s plan and past completions remain.' : 'A completion adds up to $6 within the shared $24 daily limit. Daily stock gain reached? This will still be tracked. Without an active run, no stock gain is added.'}</Confirm>}
  </Screen>;
}
