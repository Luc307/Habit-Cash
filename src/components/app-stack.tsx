import { Stack } from 'expo-router';
import { useTheme } from './theme';
import { motionDuration, useReducedMotion } from './motion';

export function AppStack() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background },
    animation: reduced ? 'none' : 'fade', animationDuration: motionDuration }} />;
}
