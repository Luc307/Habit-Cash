import { useEffect, useId, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

/** Glass belongs to controls; reading surfaces stay opaque and predictable. */
export function GlassSurface({ children, style, interactive = false, selected = false }: { children?: ReactNode; style?: StyleProp<ViewStyle>; interactive?: boolean; selected?: boolean }) {
  const { colors, isDark } = useTheme();
  const [reduced, setReduced] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const id = useId().replace(/:/g, '');
  const radius = Number(StyleSheet.flatten(style)?.borderRadius ?? 28);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then(value => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  const nativeGlass = Platform.OS === 'ios' && !reduced && isLiquidGlassAvailable();
  return <View onLayout={({ nativeEvent: { layout } }) => setSize(previous => previous.width === layout.width && previous.height === layout.height ? previous : { width: layout.width, height: layout.height })} style={[{ borderRadius: 28, borderWidth: 1, borderColor: isDark ? '#7195C34D' : 'transparent', backgroundColor: reduced || Platform.OS === 'android' ? colors.surface : colors.glass, overflow: 'hidden' }, style]}>
    {nativeGlass ? <GlassView pointerEvents="none" glassEffectStyle="regular" isInteractive={interactive} colorScheme={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      : !reduced && Platform.OS !== 'android' ? <BlurView pointerEvents="none" tint={isDark ? 'dark' : 'light'} intensity={55} style={StyleSheet.absoluteFill} /> : null}
    {!reduced && size.width > 0 && <Svg pointerEvents="none" width="100%" height="100%" style={[StyleSheet.absoluteFill, { zIndex: 0 }]}>
      <Defs>
        <LinearGradient id={`${id}-body`} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={isDark ? selected ? '#086BFC' : '#5579A5' : '#FFFFFF'} stopOpacity={isDark ? selected ? 0.95 : 0.22 : 0.86} />
          <Stop offset="0.45" stopColor={isDark ? selected ? '#073C89' : '#071120' : selected ? '#E5EFFF' : '#F7FAFE'} stopOpacity={selected ? 0.9 : 0.65} />
          <Stop offset="1" stopColor={isDark ? selected ? '#051D43' : '#030D19' : selected ? '#D0E1F7' : '#E8EFF7'} stopOpacity={0.9} />
        </LinearGradient>
        <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="0.8" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
          <Stop offset="0.27" stopColor={isDark ? selected ? '#39B9FF' : '#C3D5EC' : '#FFFFFF'} stopOpacity={0.65} />
          <Stop offset="0.58" stopColor="#5B87BF" stopOpacity={0.16} />
          <Stop offset="1" stopColor={isDark ? '#0080FF' : '#168FFF'} stopOpacity={isDark ? 0.9 : selected ? 0.75 : 0.46} />
        </LinearGradient>
        <RadialGradient id={`${id}-blue`} cx={selected ? '22%' : '104%'} cy={selected ? '0%' : '78%'} rx={selected ? '90%' : '24%'} ry="85%">
          <Stop offset="0" stopColor="#087FFF" stopOpacity={isDark ? selected ? 0.9 : 0.55 : selected ? 0.32 : 0.18} />
          <Stop offset="0.45" stopColor="#0061FF" stopOpacity={isDark ? selected ? 0.5 : 0.18 : selected ? 0.13 : 0.06} />
          <Stop offset="1" stopColor="#0061FF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={radius} fill={`url(#${id}-body)`} />
      <Rect width="100%" height="100%" rx={radius} fill={`url(#${id}-blue)`} />
      <Rect x={0.75} y={0.75} width={Math.max(0, size.width - 3.5)} height={Math.max(0, size.height - 3.5)} rx={Math.max(0, radius - 1)} fill="none" stroke={`url(#${id}-rim)`} strokeWidth={1.25} />
      {isDark && <Rect x={3} y={3} width={Math.max(0, size.width - 8)} height={Math.max(0, size.height - 8)} rx={Math.max(0, radius - 3)} fill="none" stroke={isDark ? '#BDDDFF' : '#FFFFFF'} strokeOpacity={selected ? 0.2 : 0.06} strokeWidth={1} />}
    </Svg>}
    {children}
  </View>;
}
