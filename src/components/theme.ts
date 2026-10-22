import { StyleSheet } from 'react-native';

const darkColors = {
  background: '#030F1B', surface: '#0C1927', text: '#F5F8FF', secondary: '#AAC4E6',
  divider: '#233B53', grid: '#19344F', accent: '#2C89FF', mint: '#2C89FF',
  danger: '#FF9DAA', dangerSurface: '#361D2B', empty: '#1B283C', glass: 'rgba(15,31,52,0.52)', selected: '#1A3359',
};
export type ThemeColors = typeof darkColors;
function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 624, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 84, paddingBottom: 132, gap: 26 },
    title: { color: colors.text, fontWeight: '800', fontSize: 54, letterSpacing: -2.2 },
    heading: { color: colors.text, fontWeight: '700', fontSize: 28, letterSpacing: -.8, marginTop: 8 },
    subheading: { color: colors.text, fontWeight: '700', fontSize: 21, letterSpacing: -.35 },
    text: { color: colors.text, fontSize: 16, lineHeight: 25 },
    small: { color: colors.secondary, fontSize: 13, lineHeight: 20 },
    row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
    tile: { padding: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, borderRadius: 16, gap: 12 },
    input: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.divider, borderWidth: 1, padding: 16, fontSize: 17, minHeight: 56, borderRadius: 16 },
    button: { minHeight: 52, paddingHorizontal: 18, paddingVertical: 14, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.glass, justifyContent: 'center', borderRadius: 16, overflow: 'hidden' },
    buttonText: { color: colors.text, fontSize: 15, fontWeight: '600' },
    divider: { height: 1, backgroundColor: colors.divider, marginVertical: 8 },
  });
}
const darkTheme = { colors: darkColors, styles: createStyles(darkColors), isDark: true };
// The approved visual identity is dark, independent of device appearance.
export const { colors, styles } = darkTheme;
export function useTheme() { return darkTheme; }
