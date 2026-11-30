import { Stack, type StackCardStyleInterpolator } from 'expo-router/js-stack';
import { Animated } from 'react-native';
import { motionDuration, motionEasing, pageExitDuration, pageTravel, useReducedMotion } from './motion';

const interpolatePage: StackCardStyleInterpolator = ({ current, next }) => {
  // A covering route also drives the motion of the route underneath it.
  const visibility = next ? Animated.multiply(current.progress, Animated.subtract(1, next.progress)) : current.progress;
  return {
    cardStyle: {
      opacity: visibility,
      transform: [{ translateY: visibility.interpolate({ inputRange: [0, 1], outputRange: [pageTravel, 0], extrapolate: 'clamp' }) }],
    },
  };
};

/** Keep outgoing routes mounted until their closing animation completes. */
export function AppStack() {
  const reduced = useReducedMotion();
  return <Stack screenOptions={{ title: 'Habit Cash - Build. Grow. Compete.', headerShown: false, animation: reduced ? 'none' : 'fade',
    cardStyle: { flex: 1, height: '100%', minHeight: 0, overflow: 'hidden', backgroundColor: 'transparent' }, cardShadowEnabled: false, cardOverlayEnabled: false,
    cardStyleInterpolator: reduced ? undefined : interpolatePage,
    transitionSpec: {
      open: { animation: 'timing', config: { duration: reduced ? 0 : motionDuration, easing: motionEasing } },
      close: { animation: 'timing', config: { duration: reduced ? 0 : pageExitDuration, easing: motionEasing } },
    },
  }} />;
}
