import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from './theme';

const reducedTransparencyQuery = '(prefers-reduced-transparency: reduce)';
function subscribeTransparency(listener: () => void) {
  if (Platform.OS !== 'web') return () => {};
  const query = window.matchMedia(reducedTransparencyQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const browserTransparency = () => Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia(reducedTransparencyQuery).matches;
const defaultTransparency = () => false;
const supportsGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
const lens: ViewStyle & { backdropFilter: string; backgroundImage: string } = {
  backdropFilter: 'blur(8px) saturate(1.3)',
  backgroundImage: 'linear-gradient(157deg, rgba(255,255,255,.36) 0%, rgba(255,255,255,0) 41%, rgba(255,255,255,.04) 67%, rgba(255,255,255,.19) 100%)',
};

export const glassInk = '#17212C';
export const glassWhite = '#FFFFFF';
const glassRim = 'rgba(255,255,255,0.5)';

export function GlassSurface({ children, style, interactive = false, selected = false, onDark = false, tinted = false, tintColor }: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; interactive?: boolean; selected?: boolean; onDark?: boolean; tinted?: boolean; tintColor?: string;
}) {
  const { colors, isDark } = useTheme();
  const [nativeReduced, setReduced] = useState(Platform.OS === 'ios');
  const webReduced = useSyncExternalStore(subscribeTransparency, browserTransparency, defaultTransparency);
  const reduced = Platform.OS === 'web' ? webReduced : nativeReduced;
  const radius = StyleSheet.flatten(style)?.borderRadius ?? 999;
  const dark = onDark || isDark;
  const native = !reduced && supportsGlass;
  const accent = tintColor ?? colors.accent;

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', value => {
      active = false;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceTransparencyEnabled().then(value => { if (active) setReduced(value); });
    return () => { active = false; subscription.remove(); };
  }, []);

  const opaque = reduced || Platform.OS === 'android';
  return <View style={[{ borderRadius: radius, borderCurve: 'continuous' }, style]}>
    {native ? <GlassView glassEffectStyle={tinted ? 'regular' : 'clear'} isInteractive={interactive} tintColor={tinted ? `${accent}${tintColor ? '48' : '24'}` : undefined} colorScheme={dark ? 'dark' : 'light'}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderCurve: 'continuous' }]} />
      : <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
        borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: glassRim,
        borderTopColor: dark ? '#FFFFFF76' : '#FFFFFF',
        borderBottomColor: dark ? '#FFFFFF24' : '#826E5840',
        backgroundColor: opaque ? dark ? '#2B2F38' : '#F5F5F5' : dark ? '#E0EEFF10' : '#FFFCF653',
        boxShadow: dark
          ? 'inset 0 1px 1px #FFFFFF45, inset 0 -2px 3px #FFFFFF16, 0 3px 8px #00000038'
          : 'inset 0 1px 2px #FFFFFFE8, inset 0 -2px 3px #FFFFFFAD, 0 3px 9px #44312125',
      }, Platform.OS === 'web' && !reduced && lens]} />}
    {(selected || (tinted && !native)) && <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      borderRadius: radius, backgroundColor: tinted ? `${accent}${selected ? '48' : tintColor ? '32' : '1C'}` : dark ? '#FFFFFF23' : '#10101013',
      borderWidth: 1, borderColor: tinted ? `${accent}43` : dark ? '#FFFFFF38' : '#00000018',
    }]} />}
    {children}
  </View>;
}
