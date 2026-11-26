import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tick, type TickFace } from './tick';

type Box = { x: number; y: number; width: number; height: number };
type Point = { x: number; y: number };
type Trip = { start: Point; row: Point };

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

export function useHomeTick(enabled: boolean, date: string, reduced: boolean) {
  const viewport = useRef<View>(null);
  const perch = useRef<View>(null);
  const rows = useRef(new Map<string, View>());
  const ticket = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [face, setFace] = useState<TickFace>('curious');
  const [trip, setTrip] = useState<Trip | null>(null);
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

  const hop = useCallback(async (item: string) => {
    if (!enabled) return;
    if (reduced) { react('warm'); return; }
    cancel();
    const generation = ticket.current;
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    if (generation !== ticket.current) return;
    const [screen, start, row] = await Promise.all([
      measure(viewport.current), measure(perch.current), measure(rows.current.get(item) ?? null),
    ]);
    if (generation !== ticket.current) return;
    const visible = (box: Box, bottomInset = 0) => screen
      && box.x >= screen.x - 1 && box.x + box.width <= screen.x + screen.width + 1
      && box.y >= screen.y && box.y + box.height <= screen.y + screen.height - bottomInset;
    if (!screen || !start || !row || !visible(start) || !visible(row, 60 + Math.max(bottom, 12))) {
      react('warm');
      return;
    }
    const relative = (box: Box, x = .5, y = .65) => ({ x: box.x - screen.x + box.width * x, y: box.y - screen.y + box.height * y });
    setFace('warm');
    time.setValue(0);
    setTrip({ start: relative(start), row: relative(row, .24) });
    Animated.timing(time, {
      toValue: 1, duration: 840, easing: Easing.inOut(Easing.sin),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }).start(({ finished }) => { if (finished && generation === ticket.current) cancel(); });
  }, [bottom, cancel, enabled, react, reduced, time]);

  let overlay;
  if (enabled && trip) {
    const { start, row } = trip;
    const phases = [0, .15, .38, .58, .82, 1];
    const motion = (outputRange: number[]) => time.interpolate({ inputRange: phases, outputRange });
    const rise = Math.min(44, Math.abs(row.y - start.y) * .18);
    overlay = <Animated.View testID="tick-comeback" pointerEvents="none" aria-hidden style={{
      position: 'absolute', top: -48, left: -30, zIndex: 4,
      transform: [
        { translateX: motion([start.x, start.x + 3, (start.x + row.x) / 2, row.x, (row.x + start.x) / 2, start.x]) },
        { translateY: motion([start.y + 14, start.y + 15, (start.y + row.y) / 2 - rise, row.y + 8, (row.y + start.y) / 2 - 28, start.y + 12]) },
        { rotate: time.interpolate({ inputRange: phases, outputRange: ['0deg', '-13deg', '17deg', '-13deg', '-21deg', '0deg'] }) },
        { scaleX: motion([.45, .54, 1.12, .92, .84, .45]) },
        { scaleY: motion([.45, .35, 1.25, .66, .95, .45]) },
      ],
    }}>
      <Tick size={60} face="warm" />
    </Animated.View>;
  }
  return { viewport, perch, rows, face, overlay, hidden: enabled && !!trip, cancel, react, hop };
}
