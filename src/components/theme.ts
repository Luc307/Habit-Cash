import { createContext, createElement, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { resolveAppearance } from '../domain/appearance';
import { useStore } from '../data/store';

const darkColors = {
  controlSurface: '#20324D', controlBorder: '#526A8A', controlShadow: '0 2px 5px #00000033',
  background: '#101A2D', surface: '#182741', text: '#F8F0E1', secondary: '#B4C2D8',
  divider: '#334563', grid: '#2A3B56', accent: '#88ACFF', mint: '#88ACFF',
  highlight: '#FF4D57', danger: '#EAC78B', dangerSurface: '#3A3023',
  goal: '#F6CA70', goalGlow: '#F0AD36',
  empty: '#23334F', glass: 'rgba(18,29,49,0.82)', selected: '#263E69',
};
export type ThemeColors = typeof darkColors;
const lightColors: ThemeColors = {
  controlSurface: '#FFFBF3', controlBorder: '#AA9F8E', controlShadow: '0 2px 5px #18274114',
  background: '#F7F1E6', surface: '#FFFBF3', text: '#182741', secondary: '#51617B',
  divider: '#DED8CE', grid: '#E7E1D8', accent: '#234FBD', mint: '#234FBD',
  highlight: '#B22B3D', danger: '#77511B', dangerSurface: '#F3E8D1', empty: '#EAE6DE',
  goal: '#765F39', goalGlow: '#C8BBA3',
  glass: 'rgba(255,251,243,0.82)', selected: '#BFDAFF',
};
export const goalDash = '5 8';
export const goalStrokeLayers = [
  { color: 'goalGlow', width: 8, opacity: .12 },
  { color: 'goalGlow', width: 4.5, opacity: .28 },
  { color: 'goal', width: 1.8, opacity: 1 },
] as const;
function createStyles(colors: ThemeColors) {
  const control = {
    backgroundColor: colors.controlSurface, borderWidth: 1, borderColor: colors.controlBorder,
    borderRadius: 16, borderCurve: 'continuous' as const, boxShadow: colors.controlShadow,
  };
  return StyleSheet.create({
    control,
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 624, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 84, paddingBottom: 132, gap: 30 },
    title: { color: colors.text, fontWeight: '800', fontSize: 54, letterSpacing: -2.2 },
    heading: { color: colors.text, fontWeight: '700', fontSize: 28, letterSpacing: -.8, marginTop: 8 },
    subheading: { color: colors.text, fontWeight: '700', fontSize: 21, letterSpacing: -.35 },
    text: { color: colors.text, fontSize: 16, lineHeight: 25 },
    small: { color: colors.secondary, fontSize: 13, lineHeight: 20 },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    tile: { padding: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, borderRadius: 16, gap: 12 },
    input: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.divider, borderWidth: 1, padding: 16, fontSize: 17, minHeight: 56, borderRadius: 16 },
    button: { ...control, minHeight: 52, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'center', overflow: 'hidden' },
    buttonText: { color: colors.text, fontSize: 15, fontWeight: '600' },
    divider: { height: 1, backgroundColor: colors.divider, marginVertical: 10 },
  });
}
const darkTheme = { colors: darkColors, styles: createStyles(darkColors), isDark: true };
const lightTheme = { colors: lightColors, styles: createStyles(lightColors), isDark: false };
const documentColors: ThemeColors = {
  controlSurface: '#FFFFFF', controlBorder: '#A3A3A3', controlShadow: 'none',
  background: '#FFFFFF', surface: '#FFFFFF', text: '#171717', secondary: '#525252',
  divider: '#D4D4D4', grid: '#D4D4D4', accent: '#171717', mint: '#171717',
  highlight: '#171717', danger: '#171717', dangerSurface: '#F5F5F5',
  goal: '#171717', goalGlow: '#D4D4D4', empty: '#F5F5F5', glass: '#FFFFFF', selected: '#E5E5E5',
};
const documentTheme = { colors: documentColors, styles: createStyles(documentColors), isDark: false };
// Static exports keep generated share cards independent of the app appearance.
export const { colors, styles } = darkTheme;
const ThemeContext = createContext(darkTheme);
function browserAppearance() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : null;
}
function subscribeBrowserAppearance(listener: () => void) {
  if (Platform.OS !== 'web' || typeof window.matchMedia !== 'function') return () => {};
  const queries = ['dark', 'light'].map(value => window.matchMedia(`(prefers-color-scheme: ${value})`));
  queries.forEach(query => query.addEventListener('change', listener));
  return () => queries.forEach(query => query.removeEventListener('change', listener));
}
const serverAppearance = () => null;
export function ThemeProvider({ children }: { children: ReactNode }) {
  // Store refreshes while active and on foreground, also refreshing local time and time zone.
  const { state } = useStore();
  const nativeScheme = useColorScheme();
  const webScheme = useSyncExternalStore(subscribeBrowserAppearance, browserAppearance, serverAppearance);
  useEffect(() => {
    // Do not force the resolved automatic theme: that would mask future system changes.
    if (Platform.OS !== 'web') Appearance.setColorScheme('unspecified');
  }, []);
  const [testAppearance, setTestAppearance] = useState<'light' | 'dark'>();
  const appearance = testAppearance ?? (state ? resolveAppearance(undefined, Platform.OS === 'web' ? webScheme : nativeScheme, new Date()) : 'dark');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const toggle = (event: KeyboardEvent) => {
      if (event.key !== '7' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;
      event.preventDefault();
      setTestAppearance(value => (value ?? appearance) === 'dark' ? 'light' : 'dark');
    };
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, [appearance]);
  return createElement(ThemeContext.Provider, { value: appearance === 'light' ? lightTheme : darkTheme }, children);
}
export function useTheme() { return useContext(ThemeContext); }
export function DocumentTheme({ children }: { children: ReactNode }) {
  return createElement(ThemeContext.Provider, { value: documentTheme }, children);
}
