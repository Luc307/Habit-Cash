import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { earnedGoals, GOALS } from '../../domain/goals';
import { Text, View } from 'react-native';
import { Button, Copy, Icon, Divider, Heading, Screen, useTheme } from '../../components/ui';
import { Chart, Radar } from '../../components/charts';
import { ShareControls } from '../../components/share-controls';
import { useStore } from '../../data/store';
import { boundaryFor, activityStreak, attributes, chartPoints, completionRows, dateAt, quitFinishDate } from '../../domain/model';

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const progressDate = (date: string) => dateLabel.format(new Date(`${date}T12:00:00Z`));

export default function Tracking() {
  const [inspect, setInspect] = useState(true);
  const [preset, setPreset] = useState({ days: 7 as 1 | 7 | 30 | 90, zero: false, time: 0, scale: 0 });
  const [matches, setMatches] = useState({ time: true, scale: true });
  const updateMatches = useCallback((next: { time: boolean; scale: boolean }) => setMatches(current => current.time === next.time && current.scale === next.scale ? current : next), []);
  const { colors, styles, isDark } = useTheme();
  const { state, now } = useStore();
  if (!state) return <Screen title="Progress" />;
  const today = dateAt(now, state.zone, boundaryFor(state)), habits = state.items.filter(i => i.kind !== 'task' && !i.deleted && !i.versions.at(-1)!.archived);
  const dayStreak = activityStreak(state, today);
  const run = state.runs.find(r => r.id === state.preferences.run) ?? state.runs.at(-1);
  const nextGoal = GOALS[earnedGoals(state, now).length];
  return <Screen title="Progress">
    <View style={{ gap: 14 }}>
      <Heading>Stock chart</Heading>
      <ShareControls inspect={inspect} onInspectChange={setInspect} days={preset.days} zero={preset.zero} timeMatches={matches.time} scaleMatches={matches.scale}
        onDaysChange={days => { setPreset(p => ({ ...p, days, time: p.time + 1 })); setMatches(m => ({ ...m, time: true })); }}
        onZeroChange={zero => { setPreset(p => ({ ...p, zero, scale: p.scale + 1 })); setMatches(m => ({ ...m, scale: true })); }} />
      {run && <Chart key={run.id} explorable resetTime={preset.time} resetScale={preset.scale}
        onViewportMatchChange={updateMatches} history={chartPoints(state, run, now, Infinity)} accent={colors.accent} points={chartPoints(state, run, now, preset.days)} zero={preset.zero} zone={run.zone} selectable={inspect} nowLabel goals={nextGoal ? [nextGoal] : []} goalLabels={false} />}
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <Button quiet onPress={() => router.push('/history')}>History</Button>
        {run && <Button quiet onPress={() => router.push({ pathname: '/share', params: { run: run.id } })}>Share chart</Button>}
      </View>
    </View>
    <Divider />
    <View accessible accessibilityLabel={`${dayStreak} day activity streak`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 12 }}>
      <Text style={{ fontSize: 56, lineHeight: 78, color: colors.text, fontWeight: '900' }}>{dayStreak}</Text>
      <View style={{ minWidth: 82, height: 82, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? colors.selected : colors.text, borderRadius: 24 }}><Text style={{ fontSize: 56, lineHeight: 74, textShadowColor: '#050B16', textShadowOffset: { width: 4, height: 7 }, textShadowRadius: 16 }}>🔥</Text></View>
    </View>
    <Divider /><Heading>Attributes</Heading><View><Radar counts={attributes(state, today)} /></View>
    <Divider /><View style={{ gap: 26 }}><Text accessibilityRole="header" style={[styles.heading, { color: colors.highlight, fontSize: 34 }]}>Daily progress</Text>
    {habits.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="Check" size={13} color={colors.secondary} /><Copy small>Completed</Copy></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Text style={[styles.small, { color: colors.secondary }]}>–</Text><Copy small>Missed</Copy></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="Finish" size={13} color={colors.secondary} /><Copy small>Finish date</Copy></View>
    </View> : <Copy small>Create a habit or quit objective to see daily progress.</Copy>}
    {habits.map(habit => {
      const rows = completionRows(state, habit.id, today), finish = quitFinishDate(habit, state);
      const first = rows[0]?.date, last = rows.at(-1)?.date;
      const firstWeekday = first ? new Date(`${first}T12:00:00Z`).getUTCDay() : 0;
      const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return <View key={habit.id} style={[styles.tile, { padding: 16, borderCurve: 'continuous' }]}>
        <View style={{ width: '100%', maxWidth: 252, alignSelf: 'center', gap: 10 }}>
          <View>
            <Text accessibilityRole="header" style={styles.subheading}>{habit.kind === 'quit' ? `Quit: ${habit.title}` : habit.title}</Text>
            {first && last && <Text style={styles.small}>{first === last ? progressDate(first) : `${progressDate(first)} – ${progressDate(last)}`}</Text>}
          </View>
          {rows.length > 0 && <View style={{ gap: 5 }}>
            <View style={{ flexDirection: 'row', gap: 5 }}>
              {weekdays.map((_, index) => {
                const day = weekdays[(firstWeekday + index) % 7];
                return <Text key={day} numberOfLines={1} adjustsFontSizeToFit style={[styles.small, { flex: 1, textAlign: 'center', fontSize: 10 }]}>{day}</Text>;
              })}
            </View>
            {Array.from({ length: Math.ceil(rows.length / 7) }, (_, week) => <View key={week} style={{ flexDirection: 'row', gap: 5 }}>
              {Array.from({ length: 7 }, (_, day) => {
                const row = rows[week * 7 + day];
                if (!row) return <View key={day} style={{ flex: 1, borderWidth: 1, borderColor: 'transparent' }} />;
                const target = row.date === finish, current = row.date === today;
                const completed = row.completed && row.date <= today;
                const missed = row.exists && row.planned && (habit.kind === 'quit' ? row.relapsed : !completed && row.date <= today);
                const status = completed ? habit.kind === 'quit' ? 'Clean day' : 'Completed'
                  : missed ? habit.kind === 'quit' ? 'Relapse' : 'Not completed'
                  : row.date > today ? 'Future' : current && row.planned ? 'Open today' : 'Not planned';
                return <View key={row.date} accessible
                  accessibilityLabel={`${row.date}${current ? ': Today' : ''}${target ? ': Finish date' : ''}: ${status}`}
                  style={{
                    flex: 1, aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', gap: 1,
                    backgroundColor: completed ? colors.selected : missed ? colors.surface : colors.empty,
                    borderWidth: 1,
                    borderColor: current ? colors.text : completed || target ? colors.mint : colors.divider,
                  }}>
                  {target ? <>
                    <Icon name="Finish" size={11} color={colors.text} />
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 8, fontWeight: '700', color: colors.text }}>{progressDate(row.date)}</Text>
                  </> : completed ? <Icon name="Check" size={13} color={colors.text} />
                    : missed ? <View style={{ width: 8, height: 1, backgroundColor: colors.secondary }} /> : null}
                </View>;
              })}
            </View>)}
          </View>}
          {finish && (!last || finish > last) && <Copy small>Finish date · {progressDate(finish)}</Copy>}
        </View>
      </View>;
    })}
    </View>
  </Screen>;
}
