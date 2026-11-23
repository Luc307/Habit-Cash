import { useCallback, useState } from 'react';
import { earnedGoals, GOALS } from '../../domain/goals';
import { Text, View } from 'react-native';
import { Icon, Divider, Heading, Screen, useTheme } from '../../components/ui';
import { Chart, Radar } from '../../components/charts';
import { ShareControls } from '../../components/share-controls';
import { GoalHint } from '../../components/goal-journey';
import { useStore } from '../../data/store';
import { activityStreak, attributes, chartPoints, completionRows, dateAt, quitFinishDate, replay } from '../../domain/model';

export default function Tracking() {
  const [inspect, setInspect] = useState(true);
  const [preset, setPreset] = useState({ days: 7 as 1 | 7 | 30 | 90, zero: false, time: 0, scale: 0 });
  const [matches, setMatches] = useState({ time: true, scale: true });
  const updateMatches = useCallback((next: { time: boolean; scale: boolean }) => setMatches(current => current.time === next.time && current.scale === next.scale ? current : next), []);
  const { colors, styles } = useTheme();
  const { state, now } = useStore();
  if (!state) return <Screen title="Tracking" />;
  const today = dateAt(now, state.zone, state.dayBoundaryFrom ?? Infinity), habits = state.items.filter(i => i.kind !== 'task' && !i.deleted && !i.versions.at(-1)!.archived);
  const dayStreak = activityStreak(state, today);
  const run = state.runs.find(r => r.id === state.preferences.run) ?? state.runs.at(-1);
  const nextGoal = GOALS[earnedGoals(state, now).length];
  const stockValue = run ? replay(state, now)[run.id].value : 0;
  return <Screen title="Tracking"><Divider />
    <View accessible accessibilityLabel={`${dayStreak} day activity streak`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 12 }}>
      <Text style={{ fontSize: 56, lineHeight: 78, color: colors.text, fontWeight: '900' }}>{dayStreak}</Text>
      <View style={{ minWidth: 82, height: 82, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.selected, borderRadius: 24 }}><Text style={{ fontSize: 56, lineHeight: 74, textShadowColor: '#050B16', textShadowOffset: { width: 4, height: 7 }, textShadowRadius: 16 }}>🔥</Text></View>
    </View>
    <Divider /><Heading>Attributes</Heading><Radar counts={attributes(state, today)} />
    <Divider /><Heading>Daily progress</Heading>
    {habits.map(habit => { const rows = completionRows(state, habit.id, today), finish = quitFinishDate(habit, state);
      return <View key={habit.id} style={{ gap: 12, marginBottom: 12 }}><Text style={{ color: colors.text, fontSize: 21, fontWeight: '700' }}>{habit.kind === 'quit' ? `Quit: ${habit.title}` : habit.title}</Text><View style={{ gap: 6 }}>{Array.from({ length: Math.ceil(rows.length / 7) }, (_, week) => <View key={week} style={{ flexDirection: 'row', gap: 6 }}>{Array.from({ length: 7 }, (_, day) => {
      const row = rows[week * 7 + day];
      if (!row) return <View key={`space-${day}`} style={{ flex: 1 }} />;
      const target = row.date === finish, current = row.date === today;
      const completed = row.completed && row.date <= today, missed = row.exists && row.planned && (habit.kind === 'quit' ? row.relapsed : !completed && row.date <= today);
      return <View key={row.date} accessible accessibilityLabel={`${row.date}${current ? ': Today' : ''}${target ? ': Finish date' : ''}: ${completed ? habit.kind === 'quit' ? 'Clean day' : 'Completed' : missed ? habit.kind === 'quit' ? 'Relapse' : 'Not completed' : row.date > today ? 'Future' : row.date === today && row.planned ? 'Open today' : 'Not planned'}`} style={{ flex: 1, aspectRatio: 1, borderRadius: 4, backgroundColor: completed ? '#54D5A0' : missed ? '#D76873' : colors.empty, borderWidth: current ? 2 : 1, borderColor: current ? colors.text : completed ? '#54D5A0' : missed ? '#D76873' : target ? colors.mint : colors.grid, alignItems: 'center', justifyContent: 'center', gap: 1 }} >{target && <><Icon name="Finish" size={16} color={completed || missed ? colors.background : colors.mint} /><Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 10, fontWeight: '700', color: completed || missed ? colors.background : colors.text }}>{new Date(`${row.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text></>}</View>;
    })}</View>)}</View>{finish && finish > rows.at(-1)!.date && <View accessible accessibilityLabel={`Finish ${finish}, beyond the dates shown in this calendar`} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 6 }}><Icon name="Finish" size={16} color={colors.mint} /><Text style={styles.small}>Finish beyond view: {new Date(`${finish}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text></View>}</View>; })}
    <Divider /><Heading>Share</Heading><ShareControls inspect={inspect} onInspectChange={setInspect} days={preset.days} zero={preset.zero} timeMatches={matches.time} scaleMatches={matches.scale}
      onDaysChange={days => { setPreset(p => ({ ...p, days, time: p.time + 1 })); setMatches(m => ({ ...m, time: true })); }}
      onZeroChange={zero => { setPreset(p => ({ ...p, zero, scale: p.scale + 1 })); setMatches(m => ({ ...m, scale: true })); }} />{run && <><Chart key={run.id} explorable resetTime={preset.time} resetScale={preset.scale}
      onViewportMatchChange={updateMatches} history={chartPoints(state, run, now, Infinity)} accent={colors.accent} points={chartPoints(state, run, now, preset.days)} zero={preset.zero} zone={run.zone} selectable={inspect} nowLabel goals={nextGoal ? [nextGoal] : []} goalLabels={false} /><GoalHint state={state} now={now} value={stockValue} /></>}
  </Screen>;
}

