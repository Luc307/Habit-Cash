import { StyleSheet, Text, View } from 'react-native';
import type { GoalProgress } from '../domain/personal-stock-goal';
import { Copy, useTheme } from './ui';

const euros = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function amountLabel(scaled: number, unit: string) {
  return unit === '€' ? euros.format(scaled / 100) : [numbers.format(scaled / 100), unit].filter(Boolean).join(' ');
}

export function GoalTargetProgress({ amount, showRemaining }: { amount: GoalProgress; showRemaining?: boolean }) {
  const { colors, styles } = useTheme();
  const percent = Math.min(100, amount.current / amount.target * 100);
  return <View style={layout.amount}>
    <Text style={styles.subheading}>{amountLabel(amount.current, amount.unit)} of {amountLabel(amount.target, amount.unit)}</Text>
    <View accessibilityRole="progressbar" accessibilityLabel="Progress toward your amount target"
      accessibilityValue={{ min: 0, max: 100, now: percent }} style={[layout.meter, { backgroundColor: colors.divider }]}>
      <View style={[layout.meter, { width: `${percent}%`, backgroundColor: colors.accent }]} />
    </View>
    {showRemaining && <Copy small>{amount.current >= amount.target ? 'Target reached' : amountLabel(amount.target - amount.current, amount.unit) + ' to go'} · Tracked manually</Copy>}
  </View>;
}

const layout = StyleSheet.create({
  amount: { gap: 10 },
  meter: { height: 8, borderRadius: 4 },
});
