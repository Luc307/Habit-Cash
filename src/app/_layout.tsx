import '../components/page-entrance.css';
import { usePathname } from 'expo-router';
import Head from 'expo-router/head';
import { CompetitiveProvider } from '../data/competitive';
import { RankedProvider } from '../data/ranked';
import { Platform, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../data/store';
import { ThemeProvider } from '../components/theme';
import { useTheme } from '../components/ui';
import { FeedbackProvider, useFeedback } from '../components/feedback';
import { SessionIntro } from '../components/session-intro';
import { ProgressCelebration } from '../components/progress-celebration';
import { useEffect } from 'react';
import { isPlaytest, recordAnalytics, startAnalytics, useAnalyticsPreference } from '../data/analytics';
import { MotionProvider } from '../components/motion';
import { AppStack } from '../components/app-stack';
import { FirstUseTourProvider } from '../components/first-use-tour';
import { shouldShowIntroOnRoute } from '../domain/first-use-intro';
import { Playtest } from '../components/playtest';

function SaveFeedback({ error }: { error: string }) {
  const feedback = useFeedback();
  useEffect(() => { if (error) feedback('error'); }, [error, feedback]);
  return null;
}

function AppExperience() {
  const pathname = usePathname();
  const analytics = useAnalyticsPreference();
  const previewingPlaytest = pathname === '/playtest-preview';
  useEffect(() => { if (!previewingPlaytest) return startAnalytics(); }, [previewingPlaytest]);
  useEffect(() => {
    if (pathname === '/editor' && analytics.status === 'on') recordAnalytics('objective_editor_open');
    if (isPlaytest && analytics.status === 'on' && ['/community', '/communities'].includes(pathname)) recordAnalytics('community_open');
    if (isPlaytest && analytics.status === 'on' && pathname === '/competitive') recordAnalytics('competitive_open');
  }, [pathname, analytics.status]);
  const introPreview = pathname === '/intro-preview' || pathname === '/introduction-preview';
  const showIntro = !['/playtest-feedback', '/playtest-preview'].includes(pathname) && shouldShowIntroOnRoute(Platform.OS, pathname);
  const { state, error } = useStore();
  const ready = (!!state || !!error) && (!isPlaytest || !['loading', 'ask'].includes(analytics.status));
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
    <Playtest />
    {introPreview
      ? <AppStack />
      : <SessionIntro ready={ready} enabled={showIntro}><FirstUseTourProvider enabled={showIntro && (!isPlaytest || ready)}><AppStack /><ProgressCelebration /></FirstUseTourProvider></SessionIntro>}
  </FeedbackProvider>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Head><title>Habit Cash - Build. Grow. Compete.</title><link rel="manifest" href="/manifest.webmanifest" /><link rel="apple-touch-icon" href="/icon-192.png" /></Head>
      <MotionProvider><StoreProvider><ThemeProvider><CompetitiveProvider><RankedProvider><AppExperience /></RankedProvider></CompetitiveProvider></ThemeProvider></StoreProvider></MotionProvider>
    </SafeAreaProvider>
  );
}
