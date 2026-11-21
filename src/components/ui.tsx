import { router, type Href } from 'expo-router';
import { Children, isValidElement, useEffect, useId, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Animated, Image, Platform, Pressable, StyleSheet, Text, TextInput, View, type ScrollView, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useStore } from '../data/store';
import { useCompetitive } from '../data/competitive';
import { useFeedback } from './feedback';

import { useTheme } from './theme';
import { GlassSurface } from './glass-surface';
import { usePageEntrance, useReducedMotion } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export { colors, styles, useTheme } from './theme';
export function Copy({ children, small = false }: { children: ReactNode; small?: boolean }) { const { styles } = useTheme(); return <Text style={small ? styles.small : styles.text}>{children}</Text>; }
export function Heading({ children }: { children: ReactNode }) { const { styles } = useTheme(); return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>; }
export function Divider({ tight = false }: { tight?: boolean }) { const { styles } = useTheme(); return <View style={[styles.divider, tight && { marginVertical: 0 }]} />; }
export function Button({ children, onPress, selected, disabled, quiet = false, label, style, textColor }: { children: ReactNode; onPress: () => void; selected?: boolean; disabled?: boolean; quiet?: boolean; label?: string; style?: ViewStyle; textColor?: string }) { const { colors, styles, isDark } = useTheme();
  const feedback = useFeedback();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [pressure] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (disabled || reduced) { pressure.stopAnimation(); pressure.setValue(0); }
    return () => pressure.stopAnimation();
  }, [disabled, reduced, pressure]);
  const press = (down: boolean) => {
    setPressed(down);
    pressure.stopAnimation();
    if (reduced) { pressure.setValue(0); return; }
    Animated.spring(pressure, {
      toValue: down ? 1 : 0, stiffness: down ? 420 : 300, damping: 28, mass: .7,
      overshootClamping: down, useNativeDriver: Platform.OS !== 'web',
    }).start();
  };
  const glass = !quiet && !style?.backgroundColor && !(selected && !isDark);
  return <AnimatedPressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled}
    onPressIn={() => press(true)} onPressOut={() => press(false)} onPress={() => { feedback('tap'); onPress(); }}
    style={[styles.button, quiet && { minHeight: 44, paddingVertical: 9, paddingHorizontal: 12 }, style,
      {
        backgroundColor: style?.backgroundColor ?? (selected ? colors.selected : glass ? 'transparent' : colors.controlSurface),
        borderWidth: 1,
        borderColor: colors.controlBorder,
        boxShadow: pressed ? isDark ? '0 1px 2px #00000026' : '0 1px 2px #1827410D' : colors.controlShadow,
        opacity: disabled ? .45 : 1,
      },
      { transform: [
        { scale: pressure.interpolate({ inputRange: [0, 1], outputRange: [1, .98] }) },
        { translateY: pressure.interpolate({ inputRange: [0, 1], outputRange: [0, !isDark && !quiet ? 1 : 0] }) },
      ] },
    ]}>
    {glass && <View pointerEvents="none" style={StyleSheet.absoluteFill}><GlassSurface interactive selected={selected} style={{ flex: 1, borderRadius: 15, borderWidth: 0 }} /></View>}
    <Text style={[styles.buttonText, { zIndex: 1, opacity: pressed ? .75 : 1 }, selected && { color: isDark ? colors.mint : colors.text }, textColor ? { color: textColor } : undefined]}>{children}</Text>
  </AnimatedPressable>;
}
export function FieldError({ children }: { children?: string }) {
  const { colors, styles } = useTheme();
  return children ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.text, { color: colors.highlight, fontWeight: '700', borderLeftWidth: 3, borderLeftColor: colors.highlight, paddingLeft: 10 }]}>{children}</Text> : null;
}
export function Field({ label, labelStyle, error, ...props }: TextInputProps & { label: string; labelStyle?: TextStyle; error?: string }) { const { colors, styles } = useTheme(); return <View style={{ gap: 8 }}><Text style={[styles.text, labelStyle]}>{label}</Text><FieldError>{error}</FieldError><TextInput accessibilityLabel={label} aria-invalid={!!error || undefined} placeholderTextColor={colors.secondary} selectionColor={colors.mint} style={styles.input} {...props} /></View>; }
export function Back({ fallback = '/' }: { fallback?: Href }) { return <Button quiet onPress={() => router.canGoBack() ? router.back() : router.replace(fallback)} label="Go back">Back</Button>; }
export function Screen({ children, title, back = false, backFallback, fill = false, showAccount = true, plain = false, scrollEnabled = true, scrollRef }: { children?: ReactNode; title?: string; back?: boolean; backFallback?: Href; compact?: boolean; fill?: boolean; showAccount?: boolean; plain?: boolean; scrollEnabled?: boolean; scrollRef?: Ref<ScrollView> }) { const { colors, styles, isDark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { state, error, busy, retry, clearError } = useStore();
  const arrival = usePageEntrance(!!state || !!error);
  let stage = title || back ? 1 : 0;
  const sections = Children.toArray(children).map(child => {
    if (isValidElement<ComponentProps<typeof View>>(child) && child.type === View) {
      return <Animated.View key={child.key} {...child.props} style={[child.props.style, arrival(stage++)]} />;
    }
    if (isValidElement<ComponentProps<typeof Text>>(child) && child.type === Text) {
      return <Animated.Text key={child.key} {...child.props} style={[child.props.style, arrival(stage++)]} />;
    }
    if (isValidElement(child) && [Button, Copy, Heading, Empty].some(type => type === child.type)) {
      return <Animated.View key={child.key} style={arrival(stage++)}>{child}</Animated.View>;
    }
    return child;
  });
  const account = useCompetitive();
  const needsAttention = account.conflict || (!!state?.cloud && (!account.signedIn || account.offline || !!account.error));
  const titleInset = !showAccount ? 0 : !scrollEnabled && account.signedIn && state?.profilePicture ? 68 : 44;
  const [titleWidth, setTitleWidth] = useState(320);
  const backdrop = useId().replace(/:/g, '');
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    {!plain && (Platform.OS === 'web' ? (
      <div aria-hidden style={{
        ...StyleSheet.absoluteFill,
        pointerEvents: 'none',
        backgroundImage: [
          isDark
            ? `radial-gradient(ellipse 61.54% 26.67% at 102.56% 24.44%, ${colors.accent}29, transparent)`
            : `radial-gradient(ellipse 97.44% 42.22% at 102.56% 94.44%, ${colors.accent}4D, transparent)`,
          `radial-gradient(ellipse 60.26% 26.11% at 3.08% 13.33%, ${isDark ? colors.highlight : colors.accent}4D, transparent)`,
        ].join(', '),
      }} />
    ) : (
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 390 900" preserveAspectRatio="none"><Defs><RadialGradient id={`${backdrop}-warm`} cx="12" cy="120" r="235" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={isDark ? colors.highlight : colors.accent} stopOpacity=".30" /><Stop offset="1" stopColor={isDark ? colors.highlight : colors.accent} stopOpacity="0" /></RadialGradient><RadialGradient id={backdrop} cx="400" cy={isDark ? "220" : "850"} r={isDark ? "240" : "380"} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={colors.accent} stopOpacity={isDark ? '.16' : '.30'} /><Stop offset="1" stopColor={colors.accent} stopOpacity="0" /></RadialGradient></Defs><Rect width="390" height="900" fill={`url(#${backdrop}-warm)`} /><Rect width="390" height="900" fill={`url(#${backdrop})`} /></Svg>
    ))}
    <Animated.ScrollView ref={scrollRef} style={{ flex: 1, minHeight: 0 }} scrollEnabled={scrollEnabled} nestedScrollEnabled showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, !scrollEnabled && { paddingTop: 24, gap: 16, paddingBottom: fill ? 78 + Math.max(bottom, 12) : 90 }, fill && { flexGrow: 1 }, (back || (!showAccount && !title)) && { paddingTop: 24 }, scrollEnabled && showAccount && !back && state?.profilePicture && account.signedIn && { paddingTop: 82 }]}>
    {showAccount && <Animated.View style={[{ position: 'absolute', top: 18, right: 24, zIndex: 2 }, arrival(1)]}><Pressable accessibilityRole="button" accessibilityLabel={needsAttention ? 'Account needs your attention' : 'Open your account'} accessibilityHint={needsAttention ? 'Open your account to check sign-in and sync status.' : undefined} onPress={() => router.push('/account')} style={({ pressed }) => ({ borderRadius: 28, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.controlBorder, boxShadow: colors.controlShadow, width: account.signedIn && state?.profilePicture ? 64 : 48, height: account.signedIn && state?.profilePicture ? 64 : 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: pressed ? .65 : 1 })}><View pointerEvents="none" style={StyleSheet.absoluteFill}><GlassSurface style={{ flex: 1, borderWidth: 0 }} /></View>{account.signedIn && state?.profilePicture ? <Image accessibilityLabel="Your profile picture" source={{ uri: state.profilePicture }} style={{ width: 64, height: 64, borderRadius: 32 }} /> : <Icon name="Account" />}{needsAttention && <View pointerEvents="none" style={{ position: 'absolute', right: 2, top: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.background, fontSize: 11, fontWeight: '800', lineHeight: 14 }}>!</Text></View>}</Pressable></Animated.View>}
    {back ? <><Animated.View style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingRight: showAccount ? (account.signedIn && state?.profilePicture ? 80 : 60) : 0, minHeight: showAccount ? 58 : undefined }, arrival(0)]}>{title && <Text accessibilityRole="header" style={[styles.title, { flex: 1, fontSize: 42, letterSpacing: -1.4 }]}>{title}</Text>}<Back fallback={backFallback} /></Animated.View><Divider /></> : title && <Animated.Text onLayout={e => setTitleWidth(e.nativeEvent.layout.width)} accessibilityRole="header" style={[styles.title, { fontSize: Math.min(54, Math.max(28, (titleWidth - titleInset) / (Math.max(8, title.length) * .59))), paddingRight: titleInset }, arrival(0, true)]}>{title}</Animated.Text>}
    {error ? <View accessibilityRole="alert" style={styles.tile}><Copy>{error}</Copy><View style={styles.row}><Button onPress={retry}>Retry</Button><Button quiet onPress={clearError}>Dismiss</Button></View></View> : null}
    {!state ? <View style={{ gap: 15 }}><ActivityIndicator color={colors.mint} /><Copy>Opening your data…</Copy></View> : sections}
    {busy && <Text accessibilityLiveRegion="polite" style={styles.small}>Saving…</Text>}
  </Animated.ScrollView></SafeAreaView>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) { const { styles } = useTheme(); return <View style={{ gap: 10, paddingVertical: 22 }}><Text style={styles.subheading}>{title}</Text><Copy>{children}</Copy></View>; }
export function Confirm({ title, children, action, onCancel, onConfirm }: { title: string; children: ReactNode; action: string; onCancel: () => void; onConfirm: () => void }) { const { colors, styles } = useTheme();
  return <View accessibilityViewIsModal style={[styles.tile, { borderColor: colors.mint }]}><Heading>{title}</Heading><Copy>{children}</Copy><Button onPress={onConfirm}>{action}</Button><Button quiet onPress={onCancel}>Cancel</Button></View>;
}
export function Icon({ name, color: suppliedColor, size = 22 }: { name: string; color?: string; size?: number }) { const { colors } = useTheme(); const color = suppliedColor ?? colors.text;
  const paths: Record<string, string> = { Close: 'M6 6L18 18M18 6L6 18', Image: 'M3 3H21V21H3ZM3 16L9 10L15 16L18 13L21 16M17 7H17.01', Camera: 'M3 7H7L9 4H15L17 7H21V21H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13', Flag: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Lock: 'M7 10V7A5 5 0 0 1 17 7V10M5 10H19V21H5ZM12 14V17', Sun: 'M12 3V1M12 23V21M3 12H1M23 12H21M5.6 5.6L4.2 4.2M19.8 19.8L18.4 18.4M5.6 18.4L4.2 19.8M19.8 4.2L18.4 5.6M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12', Moon: 'M21 13A9 9 0 1 1 11 3A7 7 0 0 0 21 13', Finish: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Edit: 'M16 3L21 8M4 20L9 19L21 7L17 3L5 15ZM4 20L5 15L9 19', Account: 'M20 21V19C20 15 16 14 12 14C8 14 4 15 4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7', Check: 'M5 12L10 17L20 7', Biceps: 'M7 14L5 9L7 3H12L13 6L10 7L9 10C12 8 15 9 16 12C19 11 21 13 21 16C21 20 15 22 10 21L3 18L2 13L5 11', Lamp: 'M9 18H15M10 22H14M8 14C3 9 6 2 12 2C18 2 21 9 16 14L15 17H9ZM12 12V17', Book: 'M12 5C9 3 5 3 2 4V20C6 19 9 19 12 21C15 19 18 19 22 20V4C18 3 15 3 12 5ZM12 5V21', Shield: 'M12 2L21 6V12C21 17 17 20 12 22C7 20 3 17 3 12V6Z', Chevron: 'M9 5L16 12L9 19', Home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z', Habits: 'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z', Tracking: 'M3 3V21H22M6 16L11 11L15 13L21 5', Community: 'M4 20V18C4 14 14 14 14 18V20M18 20V18C18 15 21 15 22 18V20M13 7A4 4 0 1 1 5 7A4 4 0 0 1 13 7M21 9A3 3 0 1 1 15 9A3 3 0 0 1 21 9', Competitive: 'M7 3H17V12L12 16L7 12ZM7 5H3V10L7 12M17 5H21V10L17 12M12 16V21M8 21H16' };
  return <Svg style={{ zIndex: 1 }} width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
}
