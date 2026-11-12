import { Stack, type StackCardStyleInterpolator } from 'expo-router/js-stack';
import { Easing } from 'react-native';
import { useTheme } from './theme';
import { motionDuration, motionEasing, useReducedMotion } from './motion';

const interpolatePage: StackCardStyleInterpolator = ({ current }) => ({
  cardStyle: {
    opacity: current.progress,
    transform: [{ translateX: current.progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  },
});

/** Keep outgoing routes mounted until their closing animation completes. */
export function AppStack() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return <Stack screenOptions={{ title: 'Habit Cash - Build. Grow. Compete.', headerShown: false, animation: reduced ? 'none' : 'fade',
    cardStyle: { flex: 1, height: '100%', minHeight: 0, overflow: 'hidden', backgroundColor: colors.background }, cardShadowEnabled: false, cardOverlayEnabled: false,
    cardStyleInterpolator: interpolatePage,
    transitionSpec: {
      open: { animation: 'timing', config: { duration: reduced ? 0 : motionDuration, easing: motionEasing } },
      close: { animation: 'timing', config: { duration: reduced ? 0 : 140, easing: Easing.in(Easing.cubic) } },
    },
  }} />;
}
