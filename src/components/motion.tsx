import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, type ViewStyle } from 'react-native';
import { useFeedback } from './feedback';

const ReducedMotion = createContext(true);
export const PageEntranceEnabled = createContext(true);
export const PreparingEntranceWithoutIntro = createContext(false);
export const openingHandoffMs = 80;
export const checkInSettleMs = 620;
export const motionDuration = 180;
export const motionEasing = Easing.out(Easing.cubic);

const openingDuration = 360;
const openingStagger = 34;
const openingEasing = Easing.bezier(.2, .65, .3, 1);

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
  const preparingWithoutIntro = useContext(PreparingEntranceWithoutIntro);
  const pendingWithoutIntro = useRef(false);
  const [withoutIntro, setWithoutIntro] = useState(false);
  const feedback = useFeedback();
  const cue = useRef(feedback);
  useEffect(() => { cue.current = feedback; }, [feedback]);
  const [groups] = useState(() => Array.from({ length: count }, () => new Animated.Value(1)));
  const focused = useIsFocused();
  useLayoutEffect(() => {
    const entering = enabled && ready && focused && !reduced;
    const openingWithoutIntro = entering && pendingWithoutIntro.current;
    pendingWithoutIntro.current = !enabled && preparingWithoutIntro;
    setWithoutIntro(openingWithoutIntro);
    if (reduced || !ready || !focused) return;
    const landing = entering && sound ? setTimeout(() => cue.current('arrival'), 180) : undefined;
    if (openingWithoutIntro && Platform.OS === 'web') {
      return () => clearTimeout(landing);
    }
    groups.forEach(progress => progress.setValue(0));
    if (!enabled) return;
    const animations = groups.map(progress => openingWithoutIntro ? Animated.timing(progress, {
      toValue: 1, duration: openingDuration, easing: openingEasing,
      useNativeDriver: true, isInteraction: false,
    }) : Animated.spring(progress, {
      toValue: 1, stiffness: 205, damping: 20, mass: .82,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    }));
    const stagger = Animated.stagger(openingWithoutIntro ? openingStagger : 46, animations);
    const animation = initialDelay ? Animated.sequence([Animated.delay(initialDelay), stagger]) : stagger;
    animation.start();
    return () => {
      clearTimeout(landing);
      animation.stop();
      groups.forEach(progress => progress.setValue(1));
    };
  }, [enabled, focused, groups, initialDelay, preparingWithoutIntro, ready, reduced, sound]);

  return (index: number, blurTitle = false) => {
    const progress = groups[index];
    if (reduced || !enabled || !ready) return undefined;
    if (withoutIntro && Platform.OS === 'web') {
      const delay = initialDelay + Math.min(index, groups.length - 1) * openingStagger;
      const style: Pick<ViewStyle, 'opacity'> & { animation: string } = {
        animation: `habit-cash-opening ${openingDuration}ms cubic-bezier(.2,.65,.3,1) ${delay}ms backwards`,
      };
      return style;
    }
    if (!progress) return undefined;
    return {
      opacity: progress.interpolate({ inputRange: [0, .85], outputRange: [withoutIntro ? 0 : .58, 1], extrapolate: 'clamp' }),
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
