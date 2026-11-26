import { useEffect, useId, useState, type Ref } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { coolBlue, nightInk, persimmon } from './app-palette';
import { decorativeSvgProps } from './decorative-svg-props';
import { useReducedMotion } from './motion';

export type TickFace = 'curious' | 'delight' | 'warm' | 'steady' | 'focus';

const eyes: Record<TickFace, string> = {
  curious: 'M13.5 19v1m6-1v1m-8-4q2-2 4-1',
  delight: 'M10.5 20q2.5-5 5 0m2 0q2-4 4 0',
  warm: 'M10.5 20q2.5-3.5 5 0m2 0q2-3.5 4 0',
  steady: 'M13 19v1m6-1v1m-8-4 4 1',
  focus: 'M15 19v1m6-1v1m-8-4 4 1',
};
const mouths: Record<TickFace, string> = {
  curious: 'M13 24q3 2 5.5-1',
  delight: 'M12 23h9q-4 8-9 0Z',
  warm: 'M12.5 23q4 4 8 0',
  steady: 'M13 24q3-1.5 6 0',
  focus: 'M14 24q3 2 5-1',
};

export function TickShape({ face = 'curious', small = false, gradient }: {
  face?: TickFace; small?: boolean; gradient?: string;
}) {
  return <G>
    <Path fill={gradient ? 'url(#' + gradient + ')' : persimmon}
      d="M5 19C5.5 16 7 15 10 15H12C14 11 17 10 22 8.5L31 5.2C36 3.3 38 .1 41 .7C43 1 42.5 4 42 7L39.8 23C39.3 27 40.8 32 38 34C35.8 36 29.5 36.3 27.3 34C26.1 32.8 26.2 31.8 25 31.8H21C19.4 31.8 19.7 35 15.6 35.5C11.9 36 7 35.4 7 32.2C7 30.7 7.5 29.8 8 28.4C4.5 27 2.8 26.5 3.2 23.7Z" />
    {!small && <>
      <Path d="M23 9q9-2 16-7" fill="none" stroke="#FFC196" strokeWidth="1.3" strokeLinecap="round" opacity=".63" />
      <Path d={face === 'delight' ? 'M30 24q5-1 7-8' : face === 'focus' ? 'M30 24q5 0 7-2' : 'M30 24q4 0 5-5'}
        fill="none" stroke="#B93427" strokeWidth="1.7" strokeLinecap="round" />
      <Path d={eyes[face]} fill="none" stroke={nightInk} strokeWidth="1.8" strokeLinecap="round" />
      <Path d={mouths[face]} fill={face === 'delight' ? nightInk : 'none'} stroke={nightInk} strokeWidth="1.35" strokeLinecap="round" />
    </>}
    <Path d="m23.8 24.3 2.4 2.2 4.2-4.5" fill="none" stroke={coolBlue} strokeWidth={small ? 2.8 : 2.4} strokeLinecap="round" strokeLinejoin="round" />
  </G>;
}

export function Tick({ size = 27, face, small }: { size?: number; face?: TickFace; small?: boolean }) {
  const gradient = 'tick-' + useId().replace(/[^\w-]/g, '');
  return <Svg width={size} height={size * 36 / 44} viewBox="0 0 44 36" {...decorativeSvgProps}>
    {!small && <Defs><LinearGradient id={gradient} x1="0" y1="0" x2=".75" y2="1">
      <Stop offset="0" stopColor="#FF9A67" /><Stop offset=".55" stopColor={persimmon} /><Stop offset="1" stopColor="#E3472B" />
    </LinearGradient></Defs>}
    <TickShape face={face} small={small} gradient={small ? undefined : gradient} />
  </Svg>;
}

export function TickPerch({ anchor, active, hidden, face = 'curious' }: {
  anchor?: Ref<View>; active: boolean; hidden?: boolean; face?: TickFace;
}) {
  const reduced = useReducedMotion();
  const [beat] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active || hidden || reduced) return;
    beat.setValue(0);
    const animation = Animated.timing(beat, {
      toValue: 1, duration: face === 'warm' ? 780 : 560,
      easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web', isInteraction: false,
    });
    animation.start();
    return () => { animation.stop(); beat.setValue(0); };
  }, [active, beat, face, hidden, reduced]);
  return <View ref={anchor} collapsable={false} pointerEvents="none" aria-hidden
    style={{ width: 28, height: 24, justifyContent: 'center' }}>
    {!hidden && <Animated.View style={{ transform: [
      { translateY: beat.interpolate({ inputRange: [0, .28, .58, .78, 1], outputRange: [0, face === 'steady' ? 2 : -5, 0, face === 'warm' ? -3 : 0, 0] }) },
      { rotate: beat.interpolate({ inputRange: [0, .3, .65, 1], outputRange: ['0deg', face === 'steady' ? '13deg' : '-12deg', '7deg', '0deg'] }) },
    ] }}><Tick face={face} /></Animated.View>}
  </View>;
}
