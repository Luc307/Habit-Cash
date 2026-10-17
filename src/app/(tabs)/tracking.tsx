import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, colors, Copy, Divider, Empty, Heading, Screen, styles } from '../../components/ui';
import { Chart, Radar } from '../../components/charts';
import { ShareControls } from '../../components/share-controls';
import { useStore } from '../../data/store';
import { addDays, attributes, chartPoints, dateAt, opportunities, streak, weekday } from '../../domain/model';

export default function Tracking() {
  const { state, now } = useStore();
  if (!state) return <Screen title="Tracking" />;
  const today = dateAt(now, state.zone), habits = state.items.filter(i => i.kind === 'habit');
  const selected = habits.find(i => i.id === state.preferences.habit) ?? habits.find(i => !i.versions.at(-1)!.archived);
  const counts = attributes(state, today);
  const monday = addDays(today, -((weekday(today) + 6) % 7)), first = addDays(monday, -91), last = addDays(monday, -1);
  const run = state.runs.find(r => r.id === state.preferences.run) ?? state.runs.at(-1);
  return <Screen title="Tracking"><Divider />
    <Button quiet label={`${selected ? streak(state, selected.id, today) : 0} streak for ${selected?.title ?? 'no habit'}. Open streak details`} onPress={() => router.push('/streak')}><Text style={{ fontSize: 100, fontWeight: '900' }}>{selected ? streak(state, selected.id, today) : 0}</Text>{'   '}<Text style={{ fontSize: 70, textShadowColor: '#050B16', textShadowOffset: { width: 6, height: 8 }, textShadowRadius: 13 }}>🔥</Text></Button>
    <Divider /><View style={[styles.row, { justifyContent: 'space-between' }]}><Heading>Attributes</Heading><Copy small>28D</Copy></View><Radar counts={counts} /><Button quiet onPress={() => router.push('/attributes')}>View attribute details</Button>
    <Divider /><Heading>Completion</Heading><Copy small>Last 13 completed weeks · Monday–Sunday</Copy>
    {habits.map(habit => { const rows = opportunities(state, habit.id, first, last), planned = rows.filter(r => r.planned).length, completed = rows.filter(r => r.planned && r.completed).length; return <View key={habit.id} style={{ gap: 12, marginBottom: 15 }}><Text style={styles.subheading}>{habit.title}</Text><Copy small>{planned ? `${Math.round(completed / planned * 100)}% · ${completed}/${planned} planned actions` : 'No data'}</Copy><View accessible accessibilityLabel={`${habit.title}. Completion matrix. Open dates and history for readable details.`} style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: 13 }, (_, week) => <View key={week} style={{ flex: 1, gap: 4 }}>{Array.from({ length: 7 }, (_, day) => { const r = rows[week * 7 + day]; return <View key={day} style={{ aspectRatio: 1, maxHeight: 20, backgroundColor: !r.exists ? 'transparent' : !r.planned ? colors.empty : r.completed ? colors.mint : colors.surface, borderWidth: 1, borderColor: !r.exists ? colors.grid : !r.planned ? colors.empty : r.completed ? colors.mint : colors.divider }} />; })}</View>)}</View><Button quiet onPress={() => router.push({ pathname: '/completion', params: { id: habit.id } })}>Dates & history</Button></View>; })}
    {!habits.length && <Empty title="No habits yet.">Your completion history begins with your own actions.</Empty>}
    <Copy small>Mint: completed · Outline: missed · Blue: rest day · Empty: not yet created</Copy><Button onPress={() => router.push('/history')}>Open History</Button><Divider /><Heading>Share</Heading><ShareControls />{run ? <Chart points={chartPoints(state, run, now, state.preferences.days)} zero={state.preferences.zero} zone={run.zone} /> : <Copy>No run to share yet.</Copy>}<Copy small>Stock falls $0.50 per hour.</Copy><Button onPress={() => router.push('/share')}>Preview & share</Button>
  </Screen>;
}
