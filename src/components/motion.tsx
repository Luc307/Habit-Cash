import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

const ReducedMotion = createContext(true);
export const PageEntranceEnabled = createContext(true);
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
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return <ReducedMotion.Provider value={reduced}>{children}</ReducedMotion.Provider>;
}

export function useReducedMotion() { return useContext(ReducedMotion); }

export function usePageEntrance() {
  const reduced = useReducedMotion();
  const enabled = useContext(PageEntranceEnabled);
  const [progress] = useState(() => new Animated.Value(1));
  useFocusEffect(useCallback(() => {
    if (reduced || !enabled) { progress.setValue(1); return; }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: motionDuration, easing: motionEasing,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [enabled, progress, reduced]));
  return { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [.85, 1] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] };
}
