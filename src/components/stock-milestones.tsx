import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GOALS } from '../domain/goals';
import { money } from '../domain/model';
import { useFeedback } from './feedback';
import { Copy, Heading, Icon, useTheme } from './ui';

const threshold = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function StockMilestones({ earned, value, title }: { earned: typeof GOALS; value: number; title?: string }) {
  const [expanded, setExpanded] = useState(false);
  const { colors, styles } = useTheme();
  const feedback = useFeedback();
  const next = GOALS.find(goal => !earned.includes(goal));
  const equipped = earned.find(goal => goal.title === title);

  return <View style={layout.section}>
    <Heading>Stock milestones</Heading>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => {
      feedback('tap');
      setExpanded(open => !open);
    }} style={({ pressed }) => [styles.control, layout.disclosure, pressed && { backgroundColor: colors.selected }]}>
      <Icon name={next ? 'Flag' : 'Check'} color={colors.goal} size={22} />
      <View style={layout.grow}>
        <Text style={styles.buttonText}>{next ? `Next · ${next.title}` : 'All milestones earned'}</Text>
        <Copy small>{next ? `${money(Math.max(0, next.value - value)).replace('$ ', '$')} to go · ${threshold.format(next.value)} target` : `${earned.length} of ${GOALS.length} milestones`}</Copy>
        {next && !expanded && <Copy small>{next.reward}</Copy>}
      </View>
      <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}><Icon name="Chevron" color={colors.secondary} size={17} /></View>
    </Pressable>
    {equipped && <Copy small>Equipped · {equipped.title} · {equipped.reward}</Copy>}
    {expanded && <View>
      {GOALS.map(goal => {
        const complete = earned.includes(goal);
        return <View key={goal.value} style={[layout.milestone, { borderBottomColor: colors.divider }]}>
          <Icon name={complete ? 'Check' : goal === next ? 'Flag' : 'Lock'} color={complete ? colors.accent : colors.secondary} size={18} />
          <View style={layout.grow}>
            <Text style={styles.buttonText}>{goal.title} · {threshold.format(goal.value)}</Text>
            <Copy small>{goal.reward}</Copy>
          </View>
          <Text style={[styles.small, complete && { color: colors.accent }]}>{complete ? 'Earned' : goal === next ? 'Next' : 'Upcoming'}</Text>
        </View>;
      })}
    </View>}
  </View>;
}

const layout = StyleSheet.create({
  section: { gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  disclosure: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 56 },
  milestone: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, borderBottomWidth: 1 },
});
