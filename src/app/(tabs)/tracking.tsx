import { Text, View } from 'react-native';
import { Copy, Icon, Divider, Heading, Screen, useTheme } from '../../components/ui';
import { Radar } from '../../components/charts';
import { StockChart } from '../../components/stock-chart';
import { useStore } from '../../data/store';
import { boundaryFor, activityStreak, attributes, completionRows, dateAt, quitFinishDate } from '../../domain/model';

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const progressDate = (date: string) => dateLabel.format(new Date(`${date}T12:00:00Z`));

export default function Tracking() {
  const { colors, styles, isDark } = useTheme();
  const { state, now } = useStore();
  if (!state) return <Screen title="Progress" />;
  const today = dateAt(now, state.zone, boundaryFor(state)), habits = state.items.filter(i => i.kind !== 'task' && !i.deleted && !i.versions.at(-1)!.archived);
  const dayStreak = activityStreak(state, today);
  return <Screen title="Progress">
    <View accessible accessibilityLabel={`${dayStreak} day activity streak`} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 3 }}>
      <View style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? colors.selected : '#FFE2D6', borderRadius: 15 }}><Text aria-hidden style={{ fontSize: 24 }}>🔥</Text></View>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ fontSize: 30, color: colors.text, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{dayStreak}</Text>
        <Text style={styles.text}>{dayStreak === 1 ? 'day active in a row' : 'days active in a row'}</Text>
      </View>
    </View>
    <Divider tight /><View style={{ gap: 2 }}><Heading>Attributes</Heading><Radar counts={attributes(state, today)} /></View>
    <Divider tight /><View style={{ gap: 20 }}><Heading>Daily progress</Heading>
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
    <Divider tight />
    <StockChart />
  </Screen>;
}
