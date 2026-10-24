import { CompetitiveProvider } from '../data/competitive';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../data/store';
import { useTheme } from '../components/ui';
import { FeedbackProvider, useFeedback } from '../components/feedback';
import { SessionIntro } from '../components/session-intro';
import { useEffect } from 'react';
import { MotionProvider, PageEntranceEnabled } from '../components/motion';
import { AppStack } from '../components/app-stack';

function SaveFeedback({ error }: { error: string }) {
  const feedback = useFeedback();
  useEffect(() => { if (error) feedback('error'); }, [error, feedback]);
  return null;
}

function AppExperience() {
  const { state, error } = useStore();
  return <FeedbackProvider sounds={state?.preferences.sounds} haptics={state?.preferences.haptics}>
    <SaveFeedback error={error} />
    <SessionIntro ready={!!state || !!error}><PageEntranceEnabled.Provider value={false}><AppStack /></PageEntranceEnabled.Provider></SessionIntro>
  </FeedbackProvider>;
}

export default function RootLayout() {
  const { colors, isDark } = useTheme();
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <MotionProvider><StoreProvider><CompetitiveProvider><AppExperience /></CompetitiveProvider></StoreProvider></MotionProvider>
    </SafeAreaProvider>
  );
}
