import { Text, View } from 'react-native';
import { colors, Divider, Heading, Screen } from '../../components/ui';
import { Chart, Radar } from '../../components/charts';
import { ShareControls } from '../../components/share-controls';
import { useStore } from '../../data/store';
import { attributes, chartPoints, completionRows, dateAt, streak } from '../../domain/model';

export default function Tracking() {
  const { state, now } = useStore();
  if (!state) return <Screen title="Tracking" titleSize={90} />;
  const today = dateAt(now, state.zone), habits = state.items.filter(i => i.kind === 'habit' && !i.deleted && !i.versions.at(-1)!.archived);
  const selected = habits.find(i => i.id === state.preferences.habit) ?? habits[0];
  const run = state.runs.find(r => r.id === state.preferences.run) ?? state.runs.at(-1);
  return <Screen title="Tracking" titleSize={90}><Divider />
    <View accessible accessibilityLabel={`${selected ? streak(state, selected.id, today) : 0} streak for ${selected?.title ?? 'no habit'}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 12 }}>
      <Text style={{ fontSize: 56, lineHeight: 78, color: colors.text, fontWeight: '900' }}>{selected ? streak(state, selected.id, today) : 0}</Text>
      <View style={{ minWidth: 82, height: 82, alignItems: 'center', justifyContent: 'center', backgroundColor: '#172C49', borderRadius: 24 }}><Text style={{ fontSize: 56, lineHeight: 74, textShadowColor: '#050B16', textShadowOffset: { width: 4, height: 7 }, textShadowRadius: 16 }}>🔥</Text></View>
    </View>
    <Divider /><Heading>Attributes</Heading><Radar counts={attributes(state, today)} />
    <Divider /><Heading>Completion</Heading>
    {habits.map(habit => { const rows = completionRows(state, habit.id, today); return <View key={habit.id} style={{ gap: 12, marginBottom: 12 }}><Text style={{ color: colors.text, fontSize: 21, fontWeight: '700' }}>{habit.title}</Text><View style={{ gap: 6 }}>{Array.from({ length: 4 }, (_, week) => <View key={week} style={{ flexDirection: 'row', gap: 6 }}>{rows.slice(week * 7, week * 7 + 7).map(row => {
      const completed = row.completed && row.date <= today, missed = !completed && row.date <= today && row.planned && row.exists;
      return <View key={row.date} accessible accessibilityLabel={`${row.date}: ${completed ? 'Completed' : missed ? 'Not completed' : row.date > today ? 'Future' : 'Not planned'}`} style={{ flex: 1, aspectRatio: 1, borderRadius: 4, backgroundColor: completed ? '#54D5A0' : missed ? '#D76873' : 'transparent', borderWidth: 1, borderColor: completed ? '#54D5A0' : missed ? '#D76873' : colors.grid }} />;
    })}</View>)}</View></View>; })}
    <Divider /><Heading>Share</Heading><ShareControls />{run && <Chart points={chartPoints(state, run, now, state.preferences.days)} zero={state.preferences.zero} zone={run.zone} />}
  </Screen>;
}
