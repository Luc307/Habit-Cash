import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Copy, Icon, Divider, Heading, Screen, useTheme } from '../../components/ui';
import { Radar } from '../../components/charts';
import { GlassSurface } from '../../components/glass-surface';
import { StockChart } from '../../components/stock-chart';
import { Tick } from '../../components/tick';
import { useStore } from '../../data/store';
import { addDays, boundaryFor, activityStreak, attributes, completionRows, dateAt, quitFinishDate } from '../../domain/model';
import { tickWeeklyProgress } from '../../domain/tick-progress';

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const progressDate = (date: string) => dateLabel.format(new Date(`${date}T12:00:00Z`));

export default function Tracking() {
  const { colors, styles } = useTheme();
  const { state, now } = useStore();
  const [expanded, setExpanded] = useState<string>();
  if (!state) return <Screen title="Progress" workspaceSpacing={30} />;
  const today = dateAt(now, state.zone, boundaryFor(state));
  const weekStart = addDays(today, -6);
  const habits = state.items.filter(item => item.kind !== 'task' && !item.deleted && !item.versions.at(-1)!.archived);
  const dayStreak = activityStreak(state, today);
  const insight = tickWeeklyProgress(state, today);

  return <Screen title="Progress" workspaceSpacing={30}>
    <View accessible accessibilityLabel={`${dayStreak} ${dayStreak === 1 ? 'day' : 'days'} active in a row`} style={layout.streak}>
      <Text style={[layout.streakNumber, { color: colors.text }]}>{dayStreak}</Text>
      <GlassSurface style={layout.flame}><Text aria-hidden style={{ fontSize: 47 }}>🔥</Text></GlassSurface>
    </View>
    <Divider tight />
    <View style={{ gap: 10 }}><Heading>Attributes</Heading><Radar counts={attributes(state, today)} /></View>
    <Divider tight />
    <View style={{ gap: 12 }}>
      <Heading>Daily progress</Heading>
      {habits.length ? <Copy small>{progressDate(weekStart)} – {progressDate(today)}</Copy>
        : <Copy small>Create a habit or quit objective to see daily progress.</Copy>}
      {habits.map(habit => {
        const rows = completionRows(state, habit.id, today);
        const recent = new Map((rows[0]?.date > weekStart
          ? [...completionRows(state, habit.id, weekStart), ...rows] : rows).map(row => [row.date, row]));
        const finish = quitFinishDate(habit, state);
        const open = expanded === habit.id;
        const title = habit.kind === 'quit' ? `Quit: ${habit.title}` : habit.title;

        const renderDay = (row: typeof rows[number]) => {
          const target = row.date === finish;
          const done = row.completed && row.date <= today;
          const missed = row.exists && row.planned && (habit.kind === 'quit' ? row.relapsed : !done && row.date < today);
          const status = target ? 'Finish date' : done ? habit.kind === 'quit' ? 'Clean day' : 'Completed'
            : missed ? habit.kind === 'quit' ? 'Relapse' : 'Missed'
            : row.date > today ? 'Upcoming' : row.date === today && row.planned ? 'Open today' : 'Not planned';
          return <View key={row.date} accessible accessibilityLabel={`${progressDate(row.date)}: ${status}`}
            style={[layout.day, {
              backgroundColor: done ? colors.selected : colors.surface,
              borderColor: row.date === today ? colors.accent : colors.divider,
            }]}>
            {target ? <Icon name="Finish" size={14} color={colors.accent} />
              : done ? <Icon name="Check" size={14} color={colors.accent} />
              : <Text aria-hidden style={styles.small}>{missed ? '–' : '·'}</Text>}
            {open && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.small, layout.dayLabel]}>{progressDate(row.date)}</Text>}
          </View>;
        };

        return <View key={habit.id} style={{ gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${open ? 'collapse' : 'show'} daily history`}
            accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? undefined : habit.id)}
            style={({ pressed }) => [layout.habit, { opacity: pressed ? .65 : 1 }]}>
            <Text style={[styles.text, layout.habitName]}>{title}</Text>
            <Text style={[styles.small, { color: colors.accent }]}>{open ? 'Hide history' : 'History'}</Text>
          </Pressable>
          {open ? <View style={{ gap: 5 }}>
            {Array.from({ length: Math.ceil(rows.length / 7) }, (_, week) =>
              <View key={week} style={layout.week}>{rows.slice(week * 7, week * 7 + 7).map(renderDay)}</View>)}
            {finish && <Copy small>Finish date · {progressDate(finish)}</Copy>}
          </View> : <View style={layout.week}>
            {Array.from({ length: 7 }, (_, index) => {
              const date = addDays(weekStart, index);
              const row = recent.get(date);
              return row ? renderDay(row) : <View key={date} style={layout.daySlot} />;
            })}
          </View>}
        </View>;
      })}
      {insight && <View style={[layout.insight, { backgroundColor: colors.surface }]}>
        <Tick face="focus" size={35} />
        <View style={{ flex: 1, gap: 6 }}>
          <Copy small>{insight.item.title} · {insight.completed} of {insight.dates.length} planned check-ins logged in the last seven days.</Copy>
          <Copy small>{insight.dates.map(progressDate).join(' · ')}</Copy>
          <Button quiet label={`Edit ${insight.item.title}`}
            onPress={() => router.push({ pathname: '/editor', params: { id: insight.item.id } })}>Edit habit</Button>
        </View>
      </View>}
    </View>
    <Divider tight />
    <StockChart />
  </Screen>;
}

const layout = StyleSheet.create({
  streak: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22, paddingVertical: 14 },
  streakNumber: { fontSize: 58, fontWeight: '800', letterSpacing: -1.8, fontVariant: ['tabular-nums'] },
  flame: { minWidth: 70, minHeight: 66, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center', borderRadius: 22 },
  habit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 12 },
  habitName: { fontWeight: '600', flex: 1 },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, maxWidth: '14.3%', minHeight: 30, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 7 },
  daySlot: { flex: 1 },
  dayLabel: { fontSize: 10, lineHeight: 13 },
  insight: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 8, padding: 14, borderRadius: 14 },
});
