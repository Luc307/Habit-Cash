import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { money } from '../domain/model';
import { stockFrame, stockTransition } from '../domain/stock-transition';
import { Chart, type Point } from './charts';
import type { useHomeTick } from './home-tick';
import { useReducedMotion } from './motion';
import { coolBlue } from './tick';
import { Icon } from './ui';

export type CheckInCue = { item: string; date: string; positive: boolean };

export function HomeStock({
  points, value, zone, nextGoal, cue, companion, active, onOpen,
}: {
  points: Point[]; value: number; zone: string; nextGoal?: { title: string; value: number }; cue: CheckInCue | null;
  companion: ReturnType<typeof useHomeTick>; active: boolean; onOpen: () => void;
}) {
  const reduced = useReducedMotion();
  const endpoint = useRef<View>(null);
  const { width } = useWindowDimensions();
  const [frame, setFrame] = useState(() => stockFrame(points, value));
  const [landing, setLanding] = useState(false);
  const [gainStart, setGainStart] = useState<number>();
  const [gainFade] = useState(() => new Animated.Value(0));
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
    let animation: Animated.CompositeAnimation | undefined;

    setLanding(false);
    const play = async () => {
      const traveled = !!saved?.positive && delta > 0 && await hop(endpoint.current, saved.item);
      if (disposed) return;
      if (traveled) {
        setGainStart(target.value - delta);
        gainFade.setValue(0);
        Animated.timing(gainFade, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false }).start();
      }
      animation = Animated.timing(progress, {
        toValue: 1, duration: traveled ? 680 : 400, easing: Easing.inOut(Easing.cubic), useNativeDriver: false, isInteraction: false,
      });
      animation.start(({ finished }) => {
        if (!finished || disposed) return;
        publish(target);
        if (traveled) {
          setLanding(true);
          returnTimer = setTimeout(async () => {
            Animated.timing(gainFade, { toValue: 0, duration: 260, useNativeDriver: false, isInteraction: false }).start();
            if (!disposed && !(await hop(endpoint.current)) && !disposed) cancel();
          }, 780);
        }
      });
    };
    void play();
    return () => {
      disposed = true;
      clearTimeout(returnTimer);
      progress.removeListener(listener);
      animation?.stop();
      gainFade.stopAnimation();
      gainFade.setValue(0);
      cancel();
    };
  }, [signature, cue, active, reduced, hop, cancel, react, gainFade]);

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
      <Chart accent={coolBlue} points={frame.points} scale={frame} zone={zone} compact hero endpointRef={endpoint}
        tickPose={companion.onChart ? landing ? 'plant' : 'climb' : undefined} gainStart={companion.onChart ? gainStart : undefined} />
      {gainStart !== undefined && active && !reduced && (companion.onChart || companion.returning) && <Animated.View pointerEvents="none" aria-hidden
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
