import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { coolBlue, nightInk } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { Tick, type TickFace } from './tick';

type Box = { x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };
type Trip = { start: Point; row: Point; end: Point; welcome: boolean };

function measure(view: View | null) {
  return new Promise<Box | null>(resolve => {
    if (!view) { resolve(null); return; }
    const timeout = setTimeout(() => resolve(null), 70);
    view.measureInWindow((x, y, width, height) => {
      clearTimeout(timeout);
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    });
  });
}

export const tickHopMs = 320;

export function useHomeTick(enabled: boolean, date: string, reduced: boolean) {
  const viewport = useRef<View>(null);
  const perch = useRef<View>(null);
  const endpoint = useRef<View>(null);
  const rows = useRef(new Map<string, View>());
  const ticket = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [face, setFace] = useState<TickFace>('curious');
  const [trip, setTrip] = useState<Trip | 'chart' | null>(null);
  const [time] = useState(() => new Animated.Value(0));
  const { width, height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();

  const cancel = useCallback(() => {
    ticket.current++;
    clearTimeout(timer.current);
    time.stopAnimation();
    setTrip(null);
    setFace('curious');
  }, [time]);

  useLayoutEffect(() => cancel, [cancel, date, enabled, reduced, width, height]);

  const react = useCallback((next: TickFace) => {
    cancel();
    if (!enabled) return;
    setFace(next);
    timer.current = setTimeout(() => setFace('curious'), 950);
  }, [cancel, enabled]);

  const hop = useCallback(async (item: string, welcome = false) => {
    if (!enabled) return;
    const expression = welcome ? 'warm' : 'delight';
    if (reduced) { react(expression); return; }
    cancel();
    const generation = ticket.current;
    // The saved row's ref can reattach after the chart's layout effect.
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    if (generation !== ticket.current) return;
    const [screen, start, row, end] = await Promise.all([
      measure(viewport.current), measure(perch.current), measure(rows.current.get(item) ?? null), measure(welcome ? null : endpoint.current),
    ]);
    if (generation !== ticket.current) return;
    const visible = (box: Box, bottomInset = 0) => screen
      && box.x >= screen.x - 1 && box.x + box.width <= screen.x + screen.width + 1
      && box.y >= screen.y && box.y + box.height <= screen.y + screen.height - bottomInset;
    const target = welcome ? start : end;
    if (!screen || !start || !row || !target || !visible(start) || !visible(row, 60 + Math.max(bottom, 12)) || !visible(target)) {
      react(expression);
      return;
    }
    const relative = (box: Box, x = .5, y = .65) => ({ x: box.x - screen.x + box.width * x, y: box.y - screen.y + box.height * y });
    setFace(expression);
    time.setValue(0);
    const origin = relative(start);
    setTrip({ start: origin, row: relative(row, .24), end: welcome ? origin : relative(target, .5, .5), welcome });
    const landed = await new Promise<boolean>(resolve => Animated.timing(time, {
      toValue: 1, duration: welcome ? 840 : tickHopMs, easing: welcome ? Easing.inOut(Easing.sin) : Easing.linear,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }).start(({ finished }) => resolve(finished)));
    if (!landed || generation !== ticket.current) return;
    if (welcome) { cancel(); return; }
    setTrip('chart');
    timer.current = setTimeout(cancel, 890);
  }, [bottom, cancel, enabled, react, reduced, time]);

  let overlay;
  if (enabled && trip && trip !== 'chart') {
    const { start, row, end, welcome } = trip;
    const phases = [0, .15, .38, .58, .82, 1];
    const motion = (outputRange: number[]) => time.interpolate({ inputRange: phases, outputRange });
    const rise = Math.min(44, Math.abs(row.y - start.y) * .18);
    overlay = <Animated.View testID={welcome ? 'tick-comeback' : 'tick-travel'} pointerEvents="none" aria-hidden style={{
      position: 'absolute', top: -48, left: -30, zIndex: 4,
      transform: [
        { translateX: motion([start.x, start.x + 3, (start.x + row.x) / 2, row.x, (row.x + end.x) / 2, end.x]) },
        { translateY: motion([start.y + 14, start.y + 15, (start.y + row.y) / 2 - rise, row.y + 8, (row.y + end.y) / 2 - 28, end.y + 12]) },
        { rotate: time.interpolate({ inputRange: phases, outputRange: ['0deg', '-13deg', '17deg', '-13deg', '-21deg', '0deg'] }) },
        { scaleX: motion([.45, .54, 1.12, .92, .84, .45]) },
        { scaleY: motion([.45, .35, 1.25, .66, .95, .45]) },
      ],
    }}>
      <Tick size={60} face={welcome ? 'warm' : 'delight'} />
      {!welcome && <Animated.View style={{ position: 'absolute', top: 10, right: -14, width: 25, height: 25, borderRadius: 7,
        backgroundColor: coolBlue, alignItems: 'center', justifyContent: 'center',
        opacity: time.interpolate({ inputRange: [0, .56, .6, .89, 1], outputRange: [0, 0, 1, 1, 0] }),
      }}>
        <Svg width={16} height={16} viewBox="0 0 24 24" {...decorativeSvgProps}>
          <Path d="M5 12L10 17L20 7" stroke={nightInk} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Animated.View>}
    </Animated.View>;
  }
  return { viewport, perch, endpoint, rows, face, overlay, hidden: enabled && !!trip, onChart: enabled && trip === 'chart', cancel, react, hop };
}
