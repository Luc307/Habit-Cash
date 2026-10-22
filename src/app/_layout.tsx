import { CompetitiveProvider } from '../data/competitive';
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../data/store';
import { useTheme } from '../components/ui';
import { FeedbackProvider, useFeedback } from '../components/feedback';
import { SessionIntro } from '../components/session-intro';
import { useEffect } from 'react';

function SaveFeedback({ error }: { error: string }) {
  const feedback = useFeedback();
  useEffect(() => { if (error) feedback('error'); }, [error, feedback]);
  return null;
}

function AppExperience() {
  const { state, error } = useStore();
  const { colors } = useTheme();
  return <FeedbackProvider sounds={state?.preferences.sounds} haptics={state?.preferences.haptics}>
    <SaveFeedback error={error} />
    <SessionIntro ready={!!state || !!error}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'none' }} /></SessionIntro>
  </FeedbackProvider>;
}

export default function RootLayout() {
  const { colors, isDark } = useTheme();
  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
      <StoreProvider><CompetitiveProvider><AppExperience /></CompetitiveProvider></StoreProvider>
    </SafeAreaProvider>
  );
}
