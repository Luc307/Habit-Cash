import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from './theme';

const supportsGlass = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function GlassSurface({ children, style, interactive = false, selected = false }: { children?: ReactNode; style?: StyleProp<ViewStyle>; interactive?: boolean; selected?: boolean }) {
  const { colors, isDark } = useTheme();
  const [reduced, setReduced] = useState(Platform.OS === 'ios');
  const radius = StyleSheet.flatten(style)?.borderRadius ?? 28;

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

  const native = !reduced && supportsGlass;
  const blur = !reduced && !native && !selected && Platform.OS !== 'android';
  const scheme = isDark ? 'dark' : 'light';
  return <View style={[{
    borderRadius: radius, borderCurve: 'continuous', borderWidth: native ? 0 : 1,
    borderColor: colors.divider, overflow: 'hidden',
    backgroundColor: native ? 'transparent' : selected ? colors.selected : blur ? colors.glass : colors.surface,
  }, style]}>
    {native && <GlassView pointerEvents="none" isInteractive={interactive} colorScheme={scheme}
      tintColor={selected ? colors.selected : undefined}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderCurve: 'continuous' }]} />}
    {blur && <BlurView pointerEvents="none" tint={scheme} intensity={55} style={StyleSheet.absoluteFill} />}
    {children}
  </View>;
}
