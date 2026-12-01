import { TabSlot, type useTabsWithChildren } from 'expo-router/ui';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { motionDuration, motionEasing, pageExitDuration, pageTravel, useReducedMotion } from './motion';

export type TabController = Pick<ReturnType<typeof useTabsWithChildren>, 'state' | 'navigation' | 'descriptors'>;

function TabPage({ focused, reduced, children }: { focused: boolean; reduced: boolean; children: ReactNode }) {
  const [visible, setVisible] = useState(focused);
  const [progress] = useState(() => new Animated.Value(Number(focused)));
  if (focused && !visible) setVisible(true);

  useLayoutEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: Number(focused),
      duration: reduced ? 0 : focused ? motionDuration : pageExitDuration,
      easing: focused ? motionEasing : Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished && !focused) setVisible(false); });
    return () => animation.stop();
  }, [focused, progress, reduced]);

  return <Animated.View
    {...(Platform.OS === 'web' && { inert: !focused })}
    pointerEvents={focused ? 'auto' : 'none'} accessibilityElementsHidden={!focused}
    importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'} aria-hidden={!focused}
    style={[StyleSheet.absoluteFill, {
      display: (focused || (!reduced && visible)) ? 'flex' : 'none',
      zIndex: Number(focused),
      opacity: reduced ? Number(focused) : progress,
      transform: [{ translateY: reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [pageTravel, 0] }) }],
    }]}>{children}</Animated.View>;
}

const excludedTouches = new WeakSet<GestureResponderEvent['nativeEvent']>();
const swipeSlop = 12;
const swipeDistance = 56;
type SwipeDirection = -1 | 1;

/** Reserve touch starts on controls that already handle horizontal gestures. */
export function excludeTabSwipe({ nativeEvent }: GestureResponderEvent) {
  excludedTouches.add(nativeEvent);
}

export function SwipePager({ tabIndex, tabCount, width, scrollX, onSwipe }: {
  tabIndex: number; tabCount: number; width: number; scrollX: Animated.Value; onSwipe: (index: number) => void;
}) {
  const reduced = useReducedMotion();
  const swipe = useRef<{ x: number; y: number; index: number; direction?: SwipeDirection } | null>(null);
  useEffect(() => {
    const animation = reduced
      ? Animated.timing(scrollX, { toValue: tabIndex * width, duration: 0, useNativeDriver: Platform.OS !== 'web' })
      : Animated.spring(scrollX, { toValue: tabIndex * width, stiffness: 320, damping: 30, mass: .8, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [tabIndex, width, scrollX, reduced]);
  return <View style={{ flex: 1, minHeight: 0 }}
    onTouchStart={({ nativeEvent }) => {
      const { touches } = nativeEvent;
      swipe.current = touches.length === 1 && !excludedTouches.has(nativeEvent)
        ? { x: touches[0].pageX, y: touches[0].pageY, index: tabIndex }
        : null;
    }}
    onMoveShouldSetResponderCapture={({ nativeEvent }) => {
      const start = swipe.current;
      if (!start || start.index !== tabIndex || nativeEvent.touches.length !== 1) return false;
      if (Platform.OS === 'web' && (!('type' in nativeEvent) || nativeEvent.type !== 'touchmove')) return false;
      const dx = nativeEvent.pageX - start.x;
      const dy = nativeEvent.pageY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < swipeSlop) return false;
      const direction = dx < 0 ? 1 : -1;
      const next = tabIndex + direction;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || next < 0 || next >= tabCount) {
        swipe.current = null;
        return false;
      }
      start.direction = direction;
      return true;
    }}
    onResponderStart={({ nativeEvent }) => { if (nativeEvent.touches.length > 1) swipe.current = null; }}
    onResponderRelease={({ nativeEvent }) => {
      const start = swipe.current;
      swipe.current = null;
      if (!start?.direction || start.index !== tabIndex) return;
      const dx = nativeEvent.pageX - start.x;
      const dy = nativeEvent.pageY - start.y;
      if (-start.direction * dx >= Math.max(swipeDistance, Math.abs(dy) * 1.5)) onSwipe(tabIndex + start.direction);
    }}
    onResponderTerminate={() => { swipe.current = null; }}>
    <TabSlot detachInactiveScreens={false} style={{ flex: 1 }} renderFn={(descriptor, { isFocused }) =>
      <TabPage focused={isFocused} reduced={reduced}>{descriptor.render()}</TabPage>} />
  </View>;
}
