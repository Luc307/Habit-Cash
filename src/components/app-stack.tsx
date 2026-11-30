import { Stack } from 'expo-router';
import { motionDuration, useReducedMotion } from './motion';

export function AppStack() {
  const reduced = useReducedMotion();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' },
    animation: reduced ? 'none' : 'fade_from_bottom', animationDuration: motionDuration }} />;
}
