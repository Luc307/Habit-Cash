import { router } from 'expo-router';
import { useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useStore } from '../data/store';
import { useCompetitive } from '../data/competitive';
import { useFeedback } from './feedback';

import { useTheme } from './theme';
import { GlassSurface } from './glass-surface';
import { usePageEntrance } from './motion';
export { colors, styles, useTheme } from './theme';
export function Copy({ children, small = false }: { children: ReactNode; small?: boolean }) { const { styles } = useTheme(); return <Text style={small ? styles.small : styles.text}>{children}</Text>; }
export function Heading({ children }: { children: ReactNode }) { const { styles } = useTheme(); return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>; }
export function Divider({ tight = false }: { tight?: boolean }) { const { styles } = useTheme(); return <View style={[styles.divider, tight && { marginVertical: 0 }]} />; }
export function Button({ children, onPress, selected, disabled, quiet = false, label, style, textColor }: { children: ReactNode; onPress: () => void; selected?: boolean; disabled?: boolean; quiet?: boolean; label?: string; style?: ViewStyle; textColor?: string }) { const { colors, styles } = useTheme();
  const feedback = useFeedback();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled} onPress={() => { feedback('tap'); onPress(); }}
    style={[styles.button, quiet && { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 0 }, selected && { borderColor: colors.mint }, !quiet && !style?.backgroundColor && { borderColor: 'transparent' }, { opacity: disabled ? .45 : 1 }, style]}>
    {({ pressed }) => <>
      {!quiet && !style?.backgroundColor && <View pointerEvents="none" style={StyleSheet.absoluteFill}><GlassSurface interactive selected={selected} style={{ flex: 1, borderRadius: 16, borderWidth: 0 }} /></View>}
      <Text style={[styles.buttonText, { zIndex: 1, opacity: pressed ? .65 : 1 }, selected && { color: colors.mint }, textColor ? { color: textColor } : undefined]}>{children}</Text>
    </>}
  </Pressable>;
}
export function Field({ label, labelStyle, ...props }: TextInputProps & { label: string; labelStyle?: TextStyle }) { const { colors, styles } = useTheme(); return <View style={{ gap: 8 }}><Text style={[styles.text, labelStyle]}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor={colors.secondary} selectionColor={colors.mint} style={styles.input} {...props} /></View>; }
export function Back() { return <Button quiet onPress={() => router.canGoBack() ? router.back() : router.replace('/')} label="Go back">Back</Button>; }
export function Screen({ children, title, back = false, fill = false, showAccount = true }: { children?: ReactNode; title?: string; back?: boolean; compact?: boolean; fill?: boolean; showAccount?: boolean }) { const { colors, styles, isDark } = useTheme();
  const entrance = usePageEntrance();
  const { state, error, busy, retry, clearError } = useStore();
  const account = useCompetitive();
  const [titleWidth, setTitleWidth] = useState(320);
  const backdrop = useId().replace(/:/g, '');
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 390 900" preserveAspectRatio="none"><Defs><RadialGradient id={backdrop} cx="400" cy="220" r="240" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={isDark ? '#1055B2' : '#A9C8EC'} stopOpacity={isDark ? '.26' : '.36'} /><Stop offset="1" stopColor={isDark ? '#1055B2' : '#A9C8EC'} stopOpacity="0" /></RadialGradient></Defs><Rect width="390" height="900" fill={`url(#${backdrop})`} /></Svg>
    <Animated.ScrollView style={[{ flex: 1, minHeight: 0 }, entrance]} nestedScrollEnabled showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, fill && { flexGrow: 1 }, back && { paddingTop: 24 }, !back && state?.profilePicture && account.signedIn && { paddingTop: 82 }]}>
    {!back && showAccount && <Pressable accessibilityRole="button" accessibilityLabel={account.conflict ? 'Account needs your attention' : 'Open your account'} onPress={() => router.push('/account')} style={({ pressed }) => ({ position: 'absolute', top: 18, right: 24, borderRadius: 28, backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.divider, zIndex: 2, width: account.signedIn && state?.profilePicture ? 64 : 48, height: account.signedIn && state?.profilePicture ? 64 : 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: pressed ? .65 : 1 })}><View pointerEvents="none" style={StyleSheet.absoluteFill}><GlassSurface style={{ flex: 1, borderWidth: 0 }} /></View>{account.signedIn && state?.profilePicture ? <Image accessibilityLabel="Your profile picture" source={{ uri: state.profilePicture }} style={{ width: 64, height: 64, borderRadius: 32 }} /> : <Icon name="Account" />}{account.conflict && <View style={{ position: 'absolute', right: 8, top: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint }} />}</Pressable>}
    {back ? <><View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>{title && <Text accessibilityRole="header" style={[styles.title, { flex: 1, fontSize: 42, letterSpacing: -1.4 }]}>{title}</Text>}<Back /></View><Divider /></> : title && <Text onLayout={e => setTitleWidth(e.nativeEvent.layout.width)} accessibilityRole="header" style={[styles.title, { fontSize: Math.min(54, titleWidth / (8 * .59)), paddingRight: showAccount ? 44 : 0 }]}>{title}</Text>}
    {error ? <View accessibilityRole="alert" style={styles.tile}><Copy>{error}</Copy><View style={styles.row}><Button onPress={retry}>Retry</Button><Button quiet onPress={clearError}>Dismiss</Button></View></View> : null}
    {!state ? <View style={{ gap: 15 }}><ActivityIndicator color={colors.mint} /><Copy>Opening your data…</Copy></View> : children}
    {busy && <Text accessibilityLiveRegion="polite" style={styles.small}>Saving…</Text>}
  </Animated.ScrollView></SafeAreaView>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) { const { styles } = useTheme(); return <View style={{ gap: 10, paddingVertical: 22 }}><Text style={styles.subheading}>{title}</Text><Copy>{children}</Copy></View>; }
export function Confirm({ title, children, action, onCancel, onConfirm }: { title: string; children: ReactNode; action: string; onCancel: () => void; onConfirm: () => void }) { const { colors, styles } = useTheme();
  return <View accessibilityViewIsModal style={[styles.tile, { borderColor: colors.mint }]}><Heading>{title}</Heading><Copy>{children}</Copy><Button onPress={onConfirm}>{action}</Button><Button quiet onPress={onCancel}>Cancel</Button></View>;
}
export function Icon({ name, color: suppliedColor, size = 22 }: { name: string; color?: string; size?: number }) { const { colors } = useTheme(); const color = suppliedColor ?? colors.text;
  const paths: Record<string, string> = { Sun: 'M12 3V1M12 23V21M3 12H1M23 12H21M5.6 5.6L4.2 4.2M19.8 19.8L18.4 18.4M5.6 18.4L4.2 19.8M19.8 4.2L18.4 5.6M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12', Moon: 'M21 13A9 9 0 1 1 11 3A7 7 0 0 0 21 13', Finish: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Edit: 'M16 3L21 8M4 20L9 19L21 7L17 3L5 15ZM4 20L5 15L9 19', Account: 'M20 21V19C20 15 16 14 12 14C8 14 4 15 4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7', Check: 'M5 12L10 17L20 7', Biceps: 'M7 14L5 9L7 3H12L13 6L10 7L9 10C12 8 15 9 16 12C19 11 21 13 21 16C21 20 15 22 10 21L3 18L2 13L5 11', Lamp: 'M9 18H15M10 22H14M8 14C3 9 6 2 12 2C18 2 21 9 16 14L15 17H9ZM12 12V17', Book: 'M12 5C9 3 5 3 2 4V20C6 19 9 19 12 21C15 19 18 19 22 20V4C18 3 15 3 12 5ZM12 5V21', Shield: 'M12 2L21 6V12C21 17 17 20 12 22C7 20 3 17 3 12V6Z', Chevron: 'M9 5L16 12L9 19', Home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z', Habits: 'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z', Tracking: 'M3 3V21H22M6 16L11 11L15 13L21 5', Competitive: 'M7 3H17V12L12 16L7 12ZM7 5H3V10L7 12M17 5H21V10L17 12M12 16V21M8 21H16' };
  return <Svg style={{ zIndex: 1 }} width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
}
