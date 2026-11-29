import { StyleSheet, Text, View } from 'react-native';
import { GOALS } from '../domain/goals';
import { money } from '../domain/model';
import { Copy, Heading, Icon, useTheme } from './ui';

const threshold = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function StockMilestones({ earned, value, title }: { earned: typeof GOALS; value: number; title?: string }) {
  const { colors, styles } = useTheme();
  const next = GOALS.find(goal => !earned.includes(goal));
  const equipped = earned.find(goal => goal.title === title);

  return <View style={layout.section}>
    <Heading>Milestone rewards</Heading>
    <View>
      {GOALS.map(goal => {
        const complete = earned.includes(goal);
        const upcoming = goal === next;
        return <View key={goal.value} style={[layout.milestone, { borderBottomColor: colors.divider }]}>
          <Icon name={complete ? 'Check' : upcoming ? 'Flag' : 'Lock'} color={upcoming ? colors.accent : colors.secondary} size={18} />
          <View style={layout.grow}>
            <Text style={styles.buttonText}>{goal.title} · {threshold.format(goal.value)}</Text>
            <Copy small>{goal.reward}</Copy>
            {upcoming && <Text style={[styles.small, { color: colors.accent }]}>{money(Math.max(0, goal.value - value)).replace('$ ', '$')} to go</Text>}
          </View>
          <Text style={[styles.small, upcoming && { color: colors.accent }]}>{goal === equipped ? 'Equipped' : complete ? 'Earned' : upcoming ? 'Next' : 'Upcoming'}</Text>
        </View>;
      })}
    </View>
  </View>;
}

const layout = StyleSheet.create({
  section: { gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  milestone: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, borderBottomWidth: 1 },
});
