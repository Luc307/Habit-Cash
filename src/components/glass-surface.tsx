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
const lens: ViewStyle & { backdropFilter: string } = { backdropFilter: 'blur(6px) saturate(1.12)' };

export const glassInk = '#17212C';
export const glassWhite = '#FFFFFF';
export const glassRim = 'rgba(255,255,255,0.5)';

export function GlassSurface({ children, style, interactive = false, selected = false, onDark = false }: {
  children?: ReactNode; style?: StyleProp<ViewStyle>; interactive?: boolean; selected?: boolean; onDark?: boolean;
}) {
  const { isDark } = useTheme();
  const [nativeReduced, setReduced] = useState(Platform.OS === 'ios');
  const webReduced = useSyncExternalStore(subscribeTransparency, browserTransparency, defaultTransparency);
  const reduced = Platform.OS === 'web' ? webReduced : nativeReduced;
  const radius = StyleSheet.flatten(style)?.borderRadius ?? 999;
  const dark = onDark || isDark;
  const native = !reduced && supportsGlass;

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
    {native ? <GlassView glassEffectStyle="clear" isInteractive={interactive} colorScheme={dark ? 'dark' : 'light'}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderCurve: 'continuous' }]} />
      : <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
        borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: glassRim,
        borderBottomColor: 'rgba(120,120,120,0.3)',
        backgroundColor: opaque ? dark ? '#303030' : '#F5F5F5' : 'rgba(255,255,255,0.15)',
        boxShadow: 'inset 0 1px 1px #FFFFFF52, 0 2px 8px #00000020',
      }, Platform.OS === 'web' && !reduced && lens]} />}
    {selected && <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      borderRadius: radius, backgroundColor: dark ? '#FFFFFF23' : '#10101013',
      borderWidth: 1, borderColor: dark ? '#FFFFFF38' : '#00000018',
    }]} />}
    {children}
  </View>;
}
