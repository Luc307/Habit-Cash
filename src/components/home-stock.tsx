import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { money } from '../domain/model';
import { stockFrame, stockTransition } from '../domain/stock-transition';
import { Chart, type Point } from './charts';
import { useReducedMotion } from './motion';
import { coolBlue } from './app-palette';
import { Icon } from './ui';
import type { useHomeTick } from './home-tick';

export type CheckInCue = { item: string; date: string; positive: boolean; signature: boolean };

export function HomeStock({
  points, value, zone, nextGoal, cue, active, onOpen, tick,
}: {
  points: Point[]; value: number; zone: string; nextGoal?: { title: string; value: number }; cue: CheckInCue | null;
  active: boolean; onOpen: () => void; tick: ReturnType<typeof useHomeTick>;
}) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const [{ frame, gainStart }, setDisplay] = useState(() => ({ frame: stockFrame(points, value), gainStart: undefined as number | undefined }));
  const [gainFade] = useState(() => new Animated.Value(0));
  const current = useRef(frame);
  const signature = useMemo(() => JSON.stringify({ points, value }), [points, value]);
  const committed = useRef(frame);
  const previous = useRef(signature);
  const consumed = useRef<CheckInCue | null>(null);
  const { endpoint, onChart, hop, react } = tick;

  useLayoutEffect(() => {
    const changed = previous.current !== signature;
    const input = JSON.parse(signature) as { points: Point[]; value: number };
    const target = changed ? stockFrame(input.points, input.value) : committed.current;
    const delta = target.value - committed.current.value;
    previous.current = signature;
    committed.current = target;
    const saved = cue !== consumed.current ? cue : null;
    if (saved) consumed.current = saved;
    const publish = (next: typeof frame, gainStart?: number) => {
      current.current = next;
      setDisplay({ frame: next, gainStart });
    };
    if (reduced || !active) {
      if (active && saved) react(saved.positive ? 'delight' : 'steady');
      publish(target);
      return;
    }
    if (current.current === target) {
      if (saved) react(saved.positive ? 'delight' : 'steady');
      return;
    }

    const highlight = !!saved?.positive && delta > 0;
    const gainFrom = highlight ? target.value - delta : undefined;
    const progress = new Animated.Value(0);
    const from = current.current;
    const listener = progress.addListener(({ value: amount }) => publish(stockTransition(from, target, amount), gainFrom));
    const stock = Animated.timing(progress, {
      toValue: 1, duration: highlight ? 680 : 400, easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false, isInteraction: false,
    });
    const gain = highlight ? Animated.sequence([
      Animated.timing(gainFade, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false }),
      Animated.delay(760),
      Animated.timing(gainFade, { toValue: 0, duration: 260, useNativeDriver: false, isInteraction: false }),
    ]) : undefined;
    let disposed = false;
    const start = () => {
      if (disposed) return;
      stock.start(({ finished }) => { if (finished) publish(target, gainFrom); });
      gain?.start(({ finished }) => { if (finished) publish(target); });
    };
    if (highlight && saved.signature) void hop(saved.item).then(start);
    else {
      if (saved) react(saved.positive ? 'delight' : 'steady');
      start();
    }
    return () => {
      disposed = true;
      progress.removeListener(listener);
      stock.stop();
      gain?.stop();
      gainFade.setValue(0);
    };
  }, [signature, cue, active, reduced, gainFade, hop, react]);

  const price = money(frame.value).replace('$ ', '$');
  const remaining = nextGoal ? money(Math.max(0, nextGoal.value - frame.value)).replace('$ ', '$') : '';
  const goal = nextGoal ? `Next goal · ${nextGoal.title}` : 'All stock goals complete';
  return <Pressable accessibilityRole="button" accessibilityLabel={`Stock value ${money(value)}. ${goal}. ${nextGoal ? `${money(Math.max(0, nextGoal.value - value))} to go. ` : ''}Open stock chart`}
    onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? .84 : 1, paddingTop: 18, paddingBottom: 11 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text testID="home-stock-value" accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}
        style={{ flex: 1, color: '#FFF9F1', fontSize: width < 360 ? 53 : 66, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] }}>{price}</Text>
      <View style={{ width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
        <Icon name="Chevron" color={coolBlue} size={22} />
      </View>
    </View>
    <View style={{ marginTop: 16 }}>
      <Chart accent={coolBlue} points={frame.points} scale={frame} zone={zone} compact hero gainStart={active && !reduced ? gainStart : undefined}
        tickAnchor={endpoint} tickFace={onChart ? 'delight' : undefined} />
      {gainStart !== undefined && active && !reduced && <Animated.View pointerEvents="none" aria-hidden
        style={{
          position: 'absolute', top: -21, left: 0, opacity: gainFade,
          transform: [{ translateY: gainFade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        }}>
        <Text style={{ color: '#FFB89E', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>+${Math.max(0, frame.value - gainStart).toFixed(2)}</Text>
      </Animated.View>}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, paddingTop: 10 }}>
      <Text style={{ flexGrow: 1, flexShrink: 1, color: coolBlue, fontSize: 13, lineHeight: 20 }}>{goal}</Text>
      {nextGoal && <Text style={{ color: '#FFB89E', fontSize: 13, fontWeight: '700', lineHeight: 20, fontVariant: ['tabular-nums'] }}>{remaining} to go</Text>}
    </View>
  </Pressable>;
}
