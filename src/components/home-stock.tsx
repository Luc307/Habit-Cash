import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { money } from '../domain/model';
import { stockFrame, stockTransition } from '../domain/stock-transition';
import { Chart, type Point } from './charts';
import { useReducedMotion } from './motion';
import { Icon, useTheme } from './ui';

export function HomeStock({ points, value, zone, nextGoal, onOpen }: { points: Point[]; value: number; zone: string; nextGoal?: number; onOpen: () => void }) {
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
  return <Pressable accessibilityRole="button" accessibilityLabel={`Stock value ${money(value)}. Open stock goals and chart`} onPress={onOpen}
    style={({ pressed }) => [styles.tile, {
      padding: 16, borderWidth: 1, borderColor: colors.controlBorder, borderCurve: 'continuous',
      boxShadow: isDark ? '0 8px 24px #00000040' : '0 8px 24px #18274114',
      backgroundColor: pressed ? colors.selected : colors.surface,
    }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={styles.small}>Stock value</Text>
        <Text onLayout={event => setWidth(event.nativeEvent.layout.width)} adjustsFontSizeToFit numberOfLines={1}
          style={[styles.title, { color: colors.highlight, fontSize: Math.min(66, width / (money(value).length * .64)), letterSpacing: -2, fontVariant: ['tabular-nums'] }]}>{money(frame.value).replace('$ ', '$')}</Text>
      </View>
      <Icon name="Chevron" color={colors.secondary} size={18} />
    </View>
    <Chart accent={colors.accent} points={frame.points} scale={frame} zone={zone} nowLabel goals={nextGoal === undefined ? [] : [{ value: nextGoal, title: '' }]} goalLabels={false} />
  </Pressable>;
}
