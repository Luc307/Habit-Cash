import { usePathname } from 'expo-router';
import { CompetitiveProvider } from '../data/competitive';
import { RankedProvider } from '../data/ranked';
import { Platform, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../data/store';
import { ThemeProvider } from '../components/theme';
import { useTheme } from '../components/ui';
import { FeedbackProvider, useFeedback } from '../components/feedback';
import { SessionIntro } from '../components/session-intro';
import { useEffect } from 'react';
import { MotionProvider, PageEntranceEnabled } from '../components/motion';
import { AppStack } from '../components/app-stack';
import { FirstUseTourProvider } from '../components/first-use-tour';

function SaveFeedback({ error }: { error: string }) {
  const feedback = useFeedback();
  useEffect(() => { if (error) feedback('error'); }, [error, feedback]);
  return null;
}

function AppExperience() {
  const pathname = usePathname();
  const introPreview = pathname === '/intro-preview' || pathname === '/introduction-preview';
  const { state, error } = useStore();
  const { colors, isDark } = useTheme();
  useEffect(() => {
    const scheme = isDark ? 'dark' : 'light';
    if (Platform.OS === 'web') {
      document.documentElement.style.colorScheme = scheme;
      document.documentElement.style.backgroundColor = colors.background;
    }
  }, [isDark, colors.background]);
  return <FeedbackProvider sounds={state?.preferences.sounds} haptics={state?.preferences.haptics}>
    <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
    <SaveFeedback error={error} />
    {introPreview
      ? <AppStack />
      : <SessionIntro ready={!!state || !!error}><FirstUseTourProvider><PageEntranceEnabled.Provider value={false}><AppStack /></PageEntranceEnabled.Provider></FirstUseTourProvider></SessionIntro>}
  </FeedbackProvider>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MotionProvider><StoreProvider><ThemeProvider><CompetitiveProvider><RankedProvider><AppExperience /></RankedProvider></CompetitiveProvider></ThemeProvider></StoreProvider></MotionProvider>
    </SafeAreaProvider>
  );
}
