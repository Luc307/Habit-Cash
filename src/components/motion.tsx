import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, type ViewStyle } from 'react-native';

const ReducedMotion = createContext(true);
export const PageEntranceEnabled = createContext(true);
export const OpeningEntrance = createContext(0);
export const openingHandoffMs = 80;
export const checkInSettleMs = 1100;
export const motionDuration = 220;
export const motionEasing = Easing.out(Easing.cubic);

const openingDuration = 570;
const pageLift = 390;
const pageStagger = 28;
const openingStagger = 56;
const openingEasing = Easing.bezier(.16, 1, .3, 1);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(query.matches);
      update();
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return <ReducedMotion.Provider value={reduced}>{children}</ReducedMotion.Provider>;
}

export function useReducedMotion() { return useContext(ReducedMotion); }

export function useAppForeground() {
  const [active, setActive] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setActive(next === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}

export function usePageEntrance(ready: boolean, count = 6, openingDelay = 0) {
  const reduced = useReducedMotion();
  const enabled = useContext(PageEntranceEnabled);
  const opening = useContext(OpeningEntrance);
  const previousOpening = useRef(opening);
  const [fromOpening, setFromOpening] = useState(false);
  const [groups] = useState(() => Array.from({ length: count }, () => new Animated.Value(1)));
  const focused = useIsFocused();

  useLayoutEffect(() => {
    if (!enabled || !ready || !focused) return;
    const staged = opening !== previousOpening.current;
    previousOpening.current = opening;
    setFromOpening(staged);
    if (reduced || Platform.OS === 'web') return;
    groups.forEach(progress => progress.setValue(0));
    const animations = groups.map((progress, index) => Animated.timing(progress, {
      toValue: 1, duration: staged ? openingDuration : pageLift,
      delay: staged ? openingDelay + index * openingStagger : index ? 88 + index * pageStagger : 0,
      easing: openingEasing,
      useNativeDriver: true, isInteraction: false,
    }));
    const animation = Animated.parallel(animations);
    animation.start();
    return () => {
      animation.stop();
      groups.forEach(progress => progress.setValue(1));
    };
  }, [enabled, focused, groups, opening, openingDelay, ready, reduced]);

  return (index: number) => {
    if (!ready || !focused) return undefined;
    if (!enabled) return { opacity: 0 };
    if (reduced) return undefined;
    const group = Math.min(index, groups.length - 1);
    if (Platform.OS === 'web') {
      const style: Pick<ViewStyle, 'opacity'> & { animation: string } = {
        animation: fromOpening
          ? `habit-cash-opening ${openingDuration}ms cubic-bezier(.16,1,.3,1) ${openingDelay + group * openingStagger}ms backwards`
          : `habit-cash-page ${pageLift}ms cubic-bezier(.16,1,.3,1) ${group ? 88 + group * pageStagger : 0}ms backwards`,
      };
      return style;
    }
    const progress = groups[group];
    return {
      ...(Platform.OS !== 'ios' && { opacity: progress }),
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [fromOpening ? 52 : index ? 32 : 11, 0] }) }],
    };
  };
}
