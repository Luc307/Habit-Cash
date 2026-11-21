import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { money } from '../domain/model';
import type { StockGain } from '../domain/personal-stock-goal';
import { stockFrame, stockTransition } from '../domain/stock-transition';
import { Chart, type Point } from './charts';
import { useReducedMotion } from './motion';
import { Icon, useTheme } from './ui';

type HomeStockProps = {
  points: Point[];
  value: number;
  zone: string;
  nextGoal?: number;
  gain?: StockGain;
  goalTitle?: string;
  weeklyCheckIns?: number;
  onOpen: () => void;
  onEditGoal: () => void;
};

export function HomeStock({ points, value, zone, nextGoal, gain, goalTitle, weeklyCheckIns, onOpen, onEditGoal }: HomeStockProps) {
  const { colors, styles, isDark } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(320);
  const [frame, setFrame] = useState(() => stockFrame(points, value));
  const current = useRef(frame);
  const signature = JSON.stringify({ points, value });
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature && !reduced) return;
    previous.current = signature;
    const input = JSON.parse(signature) as { points: Point[]; value: number };
    const target = stockFrame(input.points, input.value), from = current.current;
    const publish = (next: typeof frame) => { current.current = next; setFrame(next); };
    if (reduced) { publish(target); return; }
    const progress = new Animated.Value(0);
    const listener = progress.addListener(({ value: amount }) => publish(stockTransition(from, target, amount)));
    const animation = Animated.timing(progress, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: false, isInteraction: false });
    animation.start(({ finished }) => { if (finished) publish(target); });
    return () => { progress.removeListener(listener); animation.stop(); };
  }, [signature, reduced]);
  const gainAmount = gain && (gain.gain < .01 ? '< $0.01' : `+${money(gain.gain).replace('$ ', '$')}`);
  const gainLabel = gain && `Last gain: ${gain.title}, ${gainAmount}.`;
  const weeklyLabel = weeklyCheckIns === undefined ? undefined
    : `${weeklyCheckIns} linked ${weeklyCheckIns === 1 ? 'check-in' : 'check-ins'} this week`;

  return <View style={[styles.tile, {
    padding: 0, gap: 0, borderWidth: 1, borderColor: colors.controlBorder, borderCurve: 'continuous',
    boxShadow: isDark ? '0 8px 24px #00000040' : '0 8px 24px #18274114',
    backgroundColor: colors.surface,
  }]}>
    <Pressable accessibilityRole="button" onPress={onOpen}
      accessibilityLabel={[`Stock value ${money(value)}.`, gainLabel, 'Open stock goals and chart'].filter(Boolean).join(' ')}
      style={({ pressed }) => ({ padding: 16, gap: 10, opacity: pressed ? .72 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={styles.small}>Stock value</Text>
          <Text onLayout={event => setWidth(event.nativeEvent.layout.width)} adjustsFontSizeToFit numberOfLines={1}
            style={[styles.title, { color: colors.highlight, fontSize: Math.min(66, width / (money(value).length * .64)), letterSpacing: -2, fontVariant: ['tabular-nums'] }]}>{money(frame.value).replace('$ ', '$')}</Text>
        </View>
        <Icon name="Chevron" color={colors.secondary} size={18} />
      </View>
      {gain && <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
        <Text style={[styles.small, { flexShrink: 1 }]}>Last gain · {gain.title}</Text>
        <Text style={[styles.small, { color: colors.mint, fontWeight: '700', fontVariant: ['tabular-nums'] }]}>{gainAmount}</Text>
      </View>}
      <Chart accent={colors.accent} points={frame.points} scale={frame} zone={zone} nowLabel
        goals={nextGoal === undefined ? [] : [{ value: nextGoal, title: '' }]} goalLabels={false} />
    </Pressable>
    <Pressable accessibilityRole="button" onPress={onEditGoal}
      accessibilityLabel={goalTitle ? [goalTitle, weeklyLabel, 'Edit personal goal'].filter(Boolean).join('. ') : 'Set a personal goal'}
      style={({ pressed }) => ({
        minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderColor: colors.controlBorder,
        flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? .72 : 1,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.text, { fontWeight: '700' }]}>{goalTitle ?? 'Set a personal goal'}</Text>
        {weeklyLabel && <Text style={styles.small}>{weeklyLabel}</Text>}
      </View>
      <Icon name="Chevron" color={colors.secondary} size={16} />
    </Pressable>
  </View>;
}
