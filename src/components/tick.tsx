import { useEffect, useState, type Ref } from 'react';
import { Animated, AppState, Easing, Platform, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { decorativeSvgProps } from './decorative-svg-props';
import { useReducedMotion } from './motion';

export const nightInk = '#141E3D';
export const coolBlue = '#D7EFFF';
export const persimmon = '#FF5C34';
export const bubbleSeam = 'M0 0H390C335 28 266 33 197 29S51 14 0 44Z';

export type TickPose = 'curious' | 'climb' | 'plant' | 'steady';

export function TickShapes({ pose = 'curious', small = false }: { pose?: TickPose; small?: boolean }) {
  return <G>
    <Path fill={persimmon} d="M5 19C5.5 16 7 15 10 15H12C14 11 17 10 22 8.5L31 5.2C36 3.3 38 .1 41 .7C43 1 42.5 4 42 7L39.8 23C39.3 27 40.8 32 38 34C35.8 36 29.5 36.3 27.3 34C26.1 32.8 26.2 31.8 25 31.8H21C19.4 31.8 19.7 35 15.6 35.5C11.9 36 7 35.4 7 32.2C7 30.7 7.5 29.8 8 28.4C4.5 27 2.8 26.5 3.2 23.7Z" />
    {!small && (pose === 'plant'
      ? <Path d="M10.8 19q1.8-3.5 3.6 0m2.4 0q1.4-2.8 2.8 0" stroke={nightInk} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      : <G><Circle cx={pose === 'climb' ? 14 : 12.9} cy={18.8} r={pose === 'steady' ? 1.6 : 2} fill={nightInk} /><Circle cx={18.8} cy={19.4} r={1.25} fill={nightInk} /></G>)}
    {!small && <Path d={pose === 'steady' ? 'M13.5 23.4q2.6-.7 4.7-.1' : 'M13.4 23q2.5 1.2 5-1.1'} fill="none" stroke={nightInk} strokeWidth={1.4} strokeLinecap="round" />}
    <Path d="m23.8 24.3 2.4 2.2 4.2-4.5" fill="none" stroke={coolBlue} strokeWidth={small ? 2.8 : 2.4} strokeLinecap="round" strokeLinejoin="round" />
  </G>;
}

export function Tick({ size = 24, pose, small }: { size?: number; pose?: TickPose; small?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 44 36" {...decorativeSvgProps}><TickShapes pose={pose} small={small} /></Svg>;
}

export function useAppForeground() {
  const [active, setActive] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => setActive(next === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}

export function TickPerch({ active, hidden, pose = 'curious', anchor }: { active: boolean; hidden?: boolean; pose?: TickPose; anchor?: Ref<View> }) {
  const reduced = useReducedMotion();
  const foreground = useAppForeground();
  const [lean] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active || !foreground || reduced || hidden) return;
    const gesture = Animated.sequence([
      Animated.timing(lean, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
      Animated.timing(lean, { toValue: 0, duration: 360, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false }),
    ]);
    const timer = setInterval(() => gesture.start(), 9500);
    if (pose !== 'curious') gesture.start();
    return () => { clearInterval(timer); gesture.stop(); lean.setValue(0); };
  }, [active, foreground, hidden, lean, pose, reduced]);
  return <View ref={anchor} collapsable={false} pointerEvents="none" aria-hidden style={{ width: 24, height: 24 }}>
    {!hidden && <Animated.View style={{ transform: [
      { rotate: lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', pose === 'steady' ? '8deg' : '-9deg'] }) },
      { translateY: lean.interpolate({ inputRange: [0, 1], outputRange: [0, pose === 'steady' ? 1 : -2] }) },
    ] }}><Tick pose={pose} /></Animated.View>}
  </View>;
}
