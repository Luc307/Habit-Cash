import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';
import { useFeedback } from './feedback';

const ReducedMotion = createContext(true);
export const PageEntranceEnabled = createContext(true);
export const PageEntranceCycle = createContext(0);
export const introHandoffMs = 80;
export const checkInSettleMs = 240;
export const motionDuration = 180;
export const motionEasing = Easing.out(Easing.cubic);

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

export function usePageEntrance(ready: boolean, sound = true, count = 6, initialDelay = 0) {
  const reduced = useReducedMotion();
  const enabled = useContext(PageEntranceEnabled);
  const cycle = useContext(PageEntranceCycle);
  const feedback = useFeedback();
  const cue = useRef(feedback);
  useEffect(() => { cue.current = feedback; }, [feedback]);
  const [groups] = useState(() => Array.from({ length: count }, () => new Animated.Value(1)));
  const focused = useIsFocused();
  // The cycle changes on foreground returns that keep the same route focused.
  useLayoutEffect(() => {
    if (reduced || !ready || !focused) return;
    groups.forEach(progress => progress.setValue(0));
    if (!enabled) return;
    const springs = groups.map(progress => Animated.spring(progress, {
      toValue: 1, stiffness: 205, damping: 20, mass: .82,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }));
    const stagger = Animated.stagger(46, springs);
    const animation = initialDelay ? Animated.sequence([Animated.delay(initialDelay), stagger]) : stagger;
    const landing = sound ? setTimeout(() => cue.current('arrival'), 180) : undefined;
    animation.start();
    return () => {
      clearTimeout(landing);
      animation.stop();
      groups.forEach(progress => progress.setValue(1));
    };
  }, [cycle, enabled, focused, groups, initialDelay, ready, reduced, sound]);

  return (index: number, blurTitle = false) => {
    const progress = groups[index];
    if (!progress || reduced || !enabled || !ready) return undefined;
    return {
      opacity: progress.interpolate({ inputRange: [0, .85], outputRange: [.58, 1], extrapolate: 'clamp' }),
      transform: [
        { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [index === 0 ? 18 : 13, 0] }) },
        { scaleY: progress.interpolate({ inputRange: [0, .8], outputRange: [1.005, 1], extrapolate: 'clamp' }) },
      ],
      ...(Platform.OS === 'web' && blurTitle ? {
        filter: progress.interpolate({ inputRange: [0, .65], outputRange: ['blur(0.7px)', 'blur(0px)'], extrapolate: 'clamp' }),
      } : null),
    };
  };
}
