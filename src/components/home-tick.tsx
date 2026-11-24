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
    const from = at(rowId ? start : end), to = at(rowId ? end : start);
    const via = row ? { x: Math.max(0, row.x - screen.x - 24), y: row.y - screen.y - 8 }
      : { x: (from.x + to.x) * .5, y: Math.min(from.y, to.y) - 9 };
    time.setValue(0);
    atChart.current = false;
    setTrip({ from, via, to, returning: !rowId });
    const finished = await new Promise<boolean>(resolve => Animated.timing(time, {
      toValue: 1, duration: rowId ? 230 : 185, easing: Easing.linear,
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
    const move = (outputRange: number[]) => time.interpolate({ inputRange: [0, .5, 1], outputRange });
    const arc = time.interpolate({ inputRange: [0, .24, .5, .76, 1], outputRange: [0, -14, 0, -17, 0] });
    overlay = <Animated.View testID="tick-travel" pointerEvents="none" aria-hidden
      style={{
        position: 'absolute', top: 0, left: 0, zIndex: 3,
        transform: [
          { translateX: move([from.x, via.x, to.x]) },
          { translateY: Animated.add(move([from.y, via.y, to.y]), arc) },
          { rotate: time.interpolate({ inputRange: [0, .25, .5, .75, 1], outputRange: ['0deg', '-12deg', '0deg', '12deg', '0deg'] }) },
        ],
      }}><Tick pose={returning ? 'plant' : 'climb'} /></Animated.View>;
  }

  return { viewport, perch, rows, pose, hidden: enabled && !!trip, onChart: enabled && trip === 'chart', overlay, cancel, react, hop };
}
