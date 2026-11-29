import { createContext, createElement, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';
import { resolveAppearance } from '../domain/appearance';
import { useStore } from '../data/store';
import { actionPurple } from './app-palette';

const darkColors = {
  controlSurface: '#20324D', controlBorder: '#526A8A', controlShadow: '0 2px 5px #00000033',
  background: '#101A2D', surface: '#182741', text: '#F7FAFF', secondary: '#B4C2D8',
  divider: '#334563', grid: '#2A3B56', accent: '#D1AAFF', mint: '#94B7FF',
  highlight: '#FF8899', danger: '#FFB0BA', dangerSurface: '#4A2435', orange: '#FFB283',
  goal: '#F6CA70', goalGlow: '#F0AD36',
  empty: '#23334F', glass: 'rgba(18,29,49,0.82)', selected: '#362943',
};
export type ThemeColors = typeof darkColors;
const lightColors: ThemeColors = {
  controlSurface: '#FAFCFF', controlBorder: '#9BAFC8', controlShadow: '0 2px 5px #18274114',
  background: '#EFF6FF', surface: '#FAFCFF', text: '#121D31', secondary: '#495E7B',
  divider: '#CEDDF0', grid: '#DBE6F4', accent: actionPurple, mint: '#2452C2',
  highlight: '#B22B3D', danger: '#9C273B', dangerSurface: '#FBE2E7', empty: '#E0EAF7',
  goal: '#765F39', goalGlow: '#C8BBA3',
  glass: 'rgba(250,252,255,0.82)', selected: '#F1E2F4', orange: '#9B4018',
};
export const goalDash = '5 8';
export const goalStrokeLayers = [
  { color: 'goalGlow', width: 8, opacity: .12 },
  { color: 'goalGlow', width: 4.5, opacity: .28 },
  { color: 'goal', width: 1.8, opacity: 1 },
] as const;
function createStyles(colors: ThemeColors) {
  const control = {
    backgroundColor: 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: '#FFFFFF75',
    borderRadius: 999, borderCurve: 'continuous' as const, boxShadow: '0 2px 7px #00000020',
  };
  return StyleSheet.create({
    control,
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 624, alignSelf: 'center', paddingHorizontal: 24 },
    title: { color: colors.text, fontWeight: '800', fontSize: 54, letterSpacing: -2.2 },
    heading: { color: colors.text, fontWeight: '700', fontSize: 28, letterSpacing: -.8, marginTop: 8 },
    subheading: { color: colors.text, fontWeight: '700', fontSize: 21, letterSpacing: -.35 },
    text: { color: colors.text, fontSize: 16, lineHeight: 25 },
    small: { color: colors.secondary, fontSize: 13, lineHeight: 20 },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    tile: { paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider, gap: 12 },
    input: {
      color: colors.text, backgroundColor: colors.surface, borderColor: colors.secondary, borderWidth: 1, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 12, fontSize: 17, minHeight: 48,
    },
    button: { minHeight: 46, maxWidth: '100%', alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 10, justifyContent: 'center', borderRadius: 999 },
    buttonText: { color: colors.text, fontSize: 15, fontWeight: '600' },
    divider: { height: 1, backgroundColor: colors.divider, marginVertical: 10 },
  });
}
const darkTheme = { colors: darkColors, styles: createStyles(darkColors), isDark: true, isDocument: false };
const lightTheme = { colors: lightColors, styles: createStyles(lightColors), isDark: false, isDocument: false };
const documentColors: ThemeColors = {
  controlSurface: '#FFFFFF', controlBorder: '#A3A3A3', controlShadow: 'none',
  background: '#FFFFFF', surface: '#FFFFFF', text: '#101010', secondary: '#404040',
  divider: '#D4D4D4', grid: '#D4D4D4', accent: '#171717', mint: '#171717',
  highlight: '#A32135', danger: '#171717', dangerSurface: '#F5F5F5', orange: '#9B4018',
  goal: '#171717', goalGlow: '#D4D4D4', empty: '#F5F5F5', glass: '#FFFFFF', selected: '#E5E5E5',
};
const documentTheme = { colors: documentColors, styles: createStyles(documentColors), isDark: false, isDocument: true };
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
