import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native';
import { Tick, type TickPose } from './tick';

type Box = { x: number; y: number; width: number; height: number };
type Position = { x: number; y: number };
type Trip = { from: Position; via: Position; to: Position; returning: boolean };

function measure(view: View | null) {
  return new Promise<Box | null>(resolve => {
    if (!view) { resolve(null); return; }
    view.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  });
}

export function useHomeTick(enabled: boolean, date: string) {
  const viewport = useRef<View>(null);
  const perch = useRef<View>(null);
  const rows = useRef(new Map<string, View>());
  const generation = useRef(0);
  const atChart = useRef(false);
  const poseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [time] = useState(() => new Animated.Value(0));
  const [trip, setTrip] = useState<Trip | 'chart' | null>(null);
  const [pose, setPose] = useState<TickPose>('curious');
  const { width, height } = useWindowDimensions();

  const cancel = useCallback(() => {
    generation.current++;
    atChart.current = false;
    time.stopAnimation();
    setTrip(null);
  }, [time]);

  useLayoutEffect(() => () => {
    cancel();
    clearTimeout(poseTimer.current);
    setPose('curious');
  }, [cancel, enabled, date, width, height]);

  const react = useCallback((next: TickPose) => {
    if (!enabled) return;
    clearTimeout(poseTimer.current);
    setPose(next);
    poseTimer.current = setTimeout(() => setPose('curious'), 680);
  }, [enabled]);

  const hop = useCallback(async (endpoint: View | null, rowId?: string) => {
    if (!enabled || (!rowId && !atChart.current)) return false;
    const ticket = ++generation.current;
    // Let sibling row refs finish attaching after the saved state renders.
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    if (generation.current !== ticket) return false;
    const [screen, start, end, row] = await Promise.all([
      measure(viewport.current), measure(perch.current), measure(endpoint),
      measure(rowId ? rows.current.get(rowId) ?? null : null),
    ]);
    // Abort if the scroll, route, or saved check-in changed during native measurement.
    if (generation.current !== ticket || !screen || !start || !end) return false;
    const inside = (box: Box, clearance = 0) => box.y >= screen.y - 1 && box.y + box.height <= screen.y + screen.height - clearance;
    if (!inside(start) || !inside(end) || (rowId && (!row || !inside(row, 76)))) return false;
    const at = (box: Box) => ({ x: box.x - screen.x, y: box.y - screen.y });
    const home = at(start), plot = at(end);
    const from = rowId ? { x: home.x - 6, y: home.y - 6 } : plot;
    const to = rowId ? plot : { x: home.x - 6, y: home.y - 6 };
    const via = row ? { x: row.x + row.width - screen.x - 54, y: row.y - screen.y - 31 }
      : { x: (from.x + to.x) * .5, y: (from.y + to.y) * .5 - 24 };
    time.setValue(0);
    atChart.current = false;
    setTrip({ from, via, to, returning: !rowId });
    const finished = await new Promise<boolean>(resolve => Animated.timing(time, {
      toValue: 1, duration: rowId ? 970 : 440, easing: rowId ? Easing.linear : Easing.inOut(Easing.sin),
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }).start(({ finished }) => resolve(finished)));
    if (!finished || generation.current !== ticket) return false;
    atChart.current = !!rowId;
    setTrip(rowId ? 'chart' : null);
    return true;
  }, [enabled, time]);

  let overlay = null;
  if (enabled && trip && trip !== 'chart') {
    const { from, via, to, returning } = trip;
    const movement = (outputRange: number[]) => time.interpolate({
      inputRange: [0, .12, .27, .44, .56, .74, .9, 1],
      outputRange, extrapolate: 'clamp',
    });
    const mix = (a: number, b: number, fraction: number) => a + (b - a) * fraction;
    const x = returning ? time.interpolate({ inputRange: [0, .5, 1], outputRange: [from.x, via.x, to.x] })
      : movement([from.x, mix(from.x, via.x, .13), mix(from.x, via.x, .7), via.x, via.x, mix(via.x, to.x, .58), to.x + 6, to.x]);
    const y = returning ? time.interpolate({ inputRange: [0, .5, 1], outputRange: [from.y, via.y, to.y] })
      : movement([from.y, mix(from.y, via.y, .1) - 7, mix(from.y, via.y, .65) - 18, via.y, via.y,
        mix(via.y, to.y, .54) - 22, to.y - 15, to.y]);
    overlay = <Animated.View testID="tick-travel" pointerEvents="none" aria-hidden
      style={{
        position: 'absolute', top: 0, left: 0, zIndex: 3,
        transform: [
          { translateX: x },
          { translateY: y },
          { rotate: returning ? '0deg' : movement([0, -8, 9, 0, -6, -17, -7, 0]).interpolate({ inputRange: [-17, 9], outputRange: ['-17deg', '9deg'] }) },
          { scale: returning ? time.interpolate({ inputRange: [0, 1], outputRange: [1, .67] }) : movement([.67, .79, 1, .95, 1.03, 1.06, 1.03, 1]) },
        ],
      }}><Tick size={36} pose={returning ? 'plant' : 'climb'} /></Animated.View>;
  }

  return {
    viewport, perch, rows, pose, hidden: enabled && !!trip, onChart: enabled && trip === 'chart',
    returning: enabled && !!trip && trip !== 'chart' && trip.returning, overlay, cancel, react, hop,
  };
}
