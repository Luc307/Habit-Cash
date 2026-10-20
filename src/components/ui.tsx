import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '../data/store';
import { useCompetitive } from '../data/competitive';
import { useFeedback } from './feedback';

export const colors = { background: '#10264B', surface: '#17345D', text: '#FFFFFF', divider: '#3B5274', grid: '#293F63', mint: '#80FFE8', empty: '#243A5D' };
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 624, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 58, paddingBottom: 40, gap: 18 },
  title: { color: colors.text, fontWeight: '900', fontSize: 68, letterSpacing: -2.2 }, heading: { color: colors.text, fontWeight: '800', fontSize: 30, marginTop: 6 },
  subheading: { color: colors.text, fontWeight: '700', fontSize: 22 }, text: { color: colors.text, fontSize: 16, lineHeight: 25 }, small: { color: colors.text, fontSize: 13, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }, tile: { padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, borderTopRightRadius: 7, borderBottomLeftRadius: 7, gap: 8 },
  input: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.divider, borderWidth: 1, padding: 15, fontSize: 17, minHeight: 52, borderRadius: 2 },
  button: { minHeight: 50, paddingHorizontal: 17, paddingVertical: 13, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.surface, justifyContent: 'center', borderTopRightRadius: 7, borderBottomLeftRadius: 7 },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '700' }, divider: { height: 1, backgroundColor: colors.divider, marginVertical: 10 },
});
export function Copy({ children, small = false }: { children: ReactNode; small?: boolean }) { return <Text style={small ? styles.small : styles.text}>{children}</Text>; }
export function Heading({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>; }
export function Divider() { return <View style={styles.divider}><View style={{ height: 2, width: 14, backgroundColor: colors.mint }} /></View>; }
export function Button({ children, onPress, selected, disabled, quiet = false, label, style, textColor }: { children: ReactNode; onPress: () => void; selected?: boolean; disabled?: boolean; quiet?: boolean; label?: string; style?: ViewStyle; textColor?: string }) {
  const feedback = useFeedback();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={selected} accessibilityState={{ disabled: !!disabled, ...(selected !== undefined ? { selected } : {}) }} disabled={disabled} onPress={() => { feedback('tap'); onPress(); }} style={({ pressed }) => [styles.button, quiet && { backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 0 }, selected && { borderColor: colors.mint }, { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 }, style]}><Text style={[styles.buttonText, selected && { color: colors.mint }, textColor ? { color: textColor } : undefined]}>{children}</Text></Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) { return <View style={{ gap: 8 }}><Copy>{label}</Copy><TextInput accessibilityLabel={label} placeholderTextColor={colors.text} selectionColor={colors.mint} style={styles.input} {...props} /></View>; }
export function Back() { return <Button quiet onPress={() => router.canGoBack() ? router.back() : router.replace('/')} label="Go back">Back</Button>; }
export function Screen({ children, title, back = false, titleSize, fill = false }: { children?: ReactNode; title?: string; back?: boolean; compact?: boolean; titleSize?: number; fill?: boolean }) {
  const { state, error, busy, retry, clearError } = useStore();
  const account = useCompetitive();
  const [titleWidth, setTitleWidth] = useState(320);
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}><ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, fill && { flexGrow: 1 }, back && { paddingTop: 24 }, !back && state?.profilePicture && account.signedIn && { paddingTop: 90 }]}>
    {!back && <Pressable accessibilityRole="button" accessibilityLabel={account.conflict ? 'Account needs your attention' : 'Open your account'} onPress={() => router.push('/account')} style={({ pressed }) => ({ position: 'absolute', top: 18, right: 24, zIndex: 2, width: account.signedIn && state?.profilePicture ? 64 : 48, height: account.signedIn && state?.profilePicture ? 64 : 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? .65 : 1 })}>{account.signedIn && state?.profilePicture ? <Image accessibilityLabel="Your profile picture" source={{ uri: state.profilePicture }} style={{ width: 64, height: 64, borderRadius: 32 }} /> : <Icon name="Account" />}{account.conflict && <View style={{ position: 'absolute', right: 8, top: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint }} />}</Pressable>}
    {back ? <><View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>{title && <Text accessibilityRole="header" style={[styles.title, { flex: 1, fontSize: 48, letterSpacing: -1.4 }]}>{title}</Text>}<Back /></View><Divider /></> : title && <Text onLayout={e => setTitleWidth(e.nativeEvent.layout.width)} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={[styles.title, title.length > 7 && { fontSize: 56 }, titleSize ? { fontSize: Math.min(titleSize, titleWidth / (title!.length * .59)) } : undefined]}>{title}</Text>}
    {error ? <View accessibilityRole="alert" style={styles.tile}><Copy>{error}</Copy><View style={styles.row}><Button onPress={retry}>Retry</Button><Button quiet onPress={clearError}>Dismiss</Button></View></View> : null}
    {!state ? <View style={{ gap: 15 }}><ActivityIndicator color={colors.mint} /><Copy>Opening your data…</Copy></View> : children}
    {busy && <Text accessibilityLiveRegion="polite" style={styles.small}>Saving…</Text>}
  </ScrollView></SafeAreaView>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) { return <View style={{ gap: 10, paddingVertical: 22 }}><Text style={styles.subheading}>{title}</Text><Copy>{children}</Copy></View>; }
export function Confirm({ title, children, action, onCancel, onConfirm }: { title: string; children: ReactNode; action: string; onCancel: () => void; onConfirm: () => void }) {
  return <View accessibilityViewIsModal style={[styles.tile, { borderColor: colors.mint }]}><Heading>{title}</Heading><Copy>{children}</Copy><Button onPress={onConfirm}>{action}</Button><Button quiet onPress={onCancel}>Cancel</Button></View>;
}
export function Icon({ name, color = colors.text, size = 22 }: { name: string; color?: string; size?: number }) {
  const paths: Record<string, string> = { Finish: 'M5 22V3M5 4C9 1 13 7 19 3V14C13 18 9 11 5 15', Edit: 'M16 3L21 8M4 20L9 19L21 7L17 3L5 15ZM4 20L5 15L9 19', Account: 'M20 21V19C20 15 16 14 12 14C8 14 4 15 4 19V21M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7', Check: 'M5 12L10 17L20 7', Biceps: 'M7 14L5 9L7 3H12L13 6L10 7L9 10C12 8 15 9 16 12C19 11 21 13 21 16C21 20 15 22 10 21L3 18L2 13L5 11', Lamp: 'M9 18H15M10 22H14M8 14C3 9 6 2 12 2C18 2 21 9 16 14L15 17H9ZM12 12V17', Book: 'M12 5C9 3 5 3 2 4V20C6 19 9 19 12 21C15 19 18 19 22 20V4C18 3 15 3 12 5ZM12 5V21', Shield: 'M12 2L21 6V12C21 17 17 20 12 22C7 20 3 17 3 12V6Z', Chevron: 'M9 5L16 12L9 19', Home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z', Habits: 'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H21V21H15Z', Tracking: 'M3 3V21H22M6 16L11 11L15 13L21 5', Competitive: 'M7 3H17V12L12 16L7 12ZM7 5H3V10L7 12M17 5H21V10L17 12M12 16V21M8 21H16' };
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
}
