import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { money } from '../domain/model';
import { stockFrame, stockTransition } from '../domain/stock-transition';
import type { StockGain } from '../domain/personal-stock-goal';
import { Chart, type Point } from './charts';
import type { useHomeTick } from './home-tick';
import { useReducedMotion } from './motion';
import { coolBlue } from './tick';
import { Icon } from './ui';

export type CheckInCue = { item: string; date: string; positive: boolean };

export function HomeStock({
  points, value, zone, gain, cue, companion, active, onOpen,
}: {
  points: Point[]; value: number; zone: string; gain?: StockGain; cue: CheckInCue | null;
  companion: ReturnType<typeof useHomeTick>; active: boolean; onOpen: () => void;
}) {
  const reduced = useReducedMotion();
  const endpoint = useRef<View>(null);
  const { width } = useWindowDimensions();
  const [frame, setFrame] = useState(() => stockFrame(points, value));
  const [landing, setLanding] = useState(false);
  const current = useRef(frame);
  const signature = useMemo(() => JSON.stringify({ points, value }), [points, value]);
  const committed = useRef(frame);
  const previous = useRef(signature);
  const consumed = useRef<CheckInCue | null>(null);
  const { cancel, hop, react } = companion;

  useLayoutEffect(() => {
    const changed = previous.current !== signature;
    const input = JSON.parse(signature) as { points: Point[]; value: number };
    const target = changed ? stockFrame(input.points, input.value) : committed.current;
    const delta = target.value - committed.current.value;
    previous.current = signature;
    committed.current = target;
    const saved = cue !== consumed.current ? cue : null;
    if (saved) consumed.current = saved;
    const publish = (next: typeof frame) => { current.current = next; setFrame(next); };
    if (reduced || !active) { publish(target); return; }
    if (saved ? !saved.positive || delta < 0 : delta <= -.5) react('steady');
    if (current.current === target) return;

    let disposed = false;
    let returnTimer: ReturnType<typeof setTimeout> | undefined;
    const progress = new Animated.Value(0);
    const from = current.current;
    const listener = progress.addListener(({ value: amount }) => publish(stockTransition(from, target, amount)));
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false,
    });

    setLanding(false);
    const play = async () => {
      const traveled = !!saved?.positive && delta > 0 && await hop(endpoint.current, saved.item);
      if (disposed) return;
      animation.start(({ finished }) => {
        if (!finished || disposed) return;
        publish(target);
        if (traveled) {
          setLanding(true);
          returnTimer = setTimeout(async () => {
            if (!disposed && !(await hop(endpoint.current)) && !disposed) cancel();
          }, 60);
        }
      });
    };
    void play();
    return () => {
      disposed = true;
      clearTimeout(returnTimer);
      progress.removeListener(listener);
      animation.stop();
      cancel();
    };
  }, [signature, cue, active, reduced, hop, cancel, react]);

  const gainLabel = gain ? `Last gain · ${gain.title} · +${money(gain.gain).replace('$ ', '$')}` : '';
  const price = money(frame.value).replace('$ ', '$');
  return <Pressable accessibilityRole="button" accessibilityLabel={`Stock value ${money(value)}. All history. ${gainLabel ? `${gainLabel}. ` : ''}Open stock chart`}
    onPress={onOpen} style={({ pressed }) => ({ opacity: pressed ? .8 : 1, paddingBottom: 2 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Text testID="home-stock-value" adjustsFontSizeToFit numberOfLines={1}
        style={{ flex: 1, color: '#FFF9F1', fontSize: width < 360 ? 47 : 55, fontWeight: '800', letterSpacing: -1.6, fontVariant: ['tabular-nums'] }}>{price}</Text>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 44 }}>
        <Text style={{ color: coolBlue, fontSize: 13, fontWeight: '700' }}>All</Text>
        <Icon name="Chevron" color={coolBlue} size={18} />
      </View>
    </View>
    <Chart accent={coolBlue} points={frame.points} scale={frame} zone={zone} compact hero endpointRef={endpoint}
      tickPose={companion.onChart ? landing ? 'plant' : 'climb' : undefined} />
    {gainLabel ? <Text accessibilityLiveRegion="polite" style={{ color: coolBlue, fontSize: 13, lineHeight: 19, paddingBottom: 2 }}>{gainLabel}</Text> : null}
  </Pressable>;
}
