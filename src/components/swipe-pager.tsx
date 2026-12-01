import { useIsFocused } from 'expo-router';
import { TabSlot, type useTabsWithChildren } from 'expo-router/ui';
import { useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Reanimated, { cancelAnimation, Easing as SlideEasing, useAnimatedStyle, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { motionDuration, motionEasing, pageExitDuration, pageTravel, useReducedMotion } from './motion';
import { WaveLayout, WaveTab } from './wave-seam';

export type TabController = Pick<ReturnType<typeof useTabsWithChildren>, 'state' | 'navigation' | 'descriptors'>;
type Slide = { id: number; from: number; to: number; width: number };
type SwipeDirection = -1 | 1;

function TabPage({ index, width, position, sliding, focused, reduced, children }: {
  index: number; width: number; position: SharedValue<number>; sliding: boolean; focused: boolean; reduced: boolean; children: ReactNode;
}) {
  const [visible, setVisible] = useState(focused);
  const [progress] = useState(() => new Animated.Value(Number(focused)));
  if (focused && !visible) setVisible(true);

  useLayoutEffect(() => {
    if (sliding) {
      progress.setValue(Number(focused));
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: Number(focused),
      duration: reduced ? 0 : focused ? motionDuration : pageExitDuration,
      easing: focused ? motionEasing : Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start(({ finished }) => { if (finished && !focused) setVisible(false); });
    return () => animation.stop();
  }, [focused, progress, reduced, sliding]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sliding ? (index - position.value) * width : 0 }],
  }));
  return <Reanimated.View
    {...(Platform.OS === 'web' && { inert: !focused })}
    pointerEvents={focused ? 'auto' : 'none'} accessibilityElementsHidden={!focused}
    importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'} aria-hidden={!focused}
    style={[StyleSheet.absoluteFill, {
      zIndex: Number(focused),
      opacity: sliding || focused || (!reduced && visible) ? 1 : 0,
    }, slideStyle]}>
    <Animated.View style={[StyleSheet.absoluteFill, {
      opacity: sliding ? 1 : reduced ? Number(focused) : progress,
      transform: [{ translateY: sliding || reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [pageTravel, 0] }) }],
    }]}>
      <WaveTab.Provider value={index}>{children}</WaveTab.Provider>
    </Animated.View>
  </Reanimated.View>;
}

const excludedTouches = new WeakSet<GestureResponderEvent['nativeEvent']>();
const swipeSlop = 12;
const swipeDistance = 56;

/** Reserve touch starts on controls that already handle horizontal gestures. */
export function excludeTabSwipe({ nativeEvent }: GestureResponderEvent) {
  excludedTouches.add(nativeEvent);
}

export function SwipePager({ tabIndex, tabNames, width, position, onSwipe }: {
  tabIndex: number; tabNames: readonly string[]; width: number; position: SharedValue<number>; onSwipe: (index: number) => boolean;
}) {
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const wave = useContext(WaveLayout);
  const [slide, setSlide] = useState<Slide | null>(null);
  if (slide && (!focused || slide.width !== width || (tabIndex !== slide.from && tabIndex !== slide.to))) setSlide(null);
  const active = useRef<Slide | null>(null);
  const sequence = useRef(0);
  const cancelTabSwipe = wave?.cancelTabSwipe;
  const swipe = useRef<{ x: number; y: number; index: number; direction?: SwipeDirection } | null>(null);

  const clearSlide = useCallback((id: number, landed: number) => {
    const completed = active.current;
    if (!completed || completed.id !== id) return;
    active.current = null;
    wave?.finishTabSwipe(landed === completed.to);
    setSlide(null);
  }, [wave]);

  useLayoutEffect(() => {
    const current = active.current;
    if (focused && current?.width === width && (tabIndex === current.from || tabIndex === current.to)) return;
    if (current) {
      active.current = null;
      swipe.current = null;
    }
    cancelTabSwipe?.();
    position.set(reduced || !focused
      ? tabIndex
      : withSpring(tabIndex, { stiffness: 320, damping: 30, mass: .8 }));
  }, [cancelTabSwipe, focused, position, reduced, tabIndex, width]);

  useLayoutEffect(() => () => {
    cancelAnimation(position);
    if (active.current) cancelTabSwipe?.();
  }, [position, cancelTabSwipe]);

  const follow = (x: number) => {
    const start = swipe.current;
    if (!start?.direction) return;
    const distance = Math.max(0, Math.min(1, -start.direction * (x - start.x) / width));
    position.set(start.index + start.direction * distance);
  };

  const settle = (commit: boolean) => {
    swipe.current = null;
    const current = active.current;
    if (!current) return;
    const landed = commit && onSwipe(current.to) ? current.to : current.from;
    const { id } = current;
    if (reduced) {
      position.set(landed);
      clearSlide(id, landed);
      return;
    }
    position.set(withTiming(landed, { duration: 205, easing: SlideEasing.out(SlideEasing.cubic) }, finished => {
      if (finished) scheduleOnRN(clearSlide, id, landed);
    }));
  };

  return <View style={{ flex: 1, minHeight: 0 }}
    onTouchStart={({ nativeEvent }) => {
      const { touches } = nativeEvent;
      swipe.current = !active.current && touches.length === 1 && !excludedTouches.has(nativeEvent)
        ? { x: touches[0].pageX, y: touches[0].pageY, index: tabIndex }
        : null;
    }}
    onMoveShouldSetResponderCapture={({ nativeEvent }) => {
      const start = swipe.current;
      if (!start || start.index !== tabIndex || nativeEvent.touches.length !== 1 || width <= 0) return false;
      if (Platform.OS === 'web' && (!('type' in nativeEvent) || nativeEvent.type !== 'touchmove')) return false;
      const dx = nativeEvent.pageX - start.x;
      const dy = nativeEvent.pageY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < swipeSlop) return false;
      const direction = dx < 0 ? 1 : -1;
      const next = tabIndex + direction;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || next < 0 || next >= tabNames.length) {
        swipe.current = null;
        return false;
      }
      start.direction = direction;
      return true;
    }}
    onResponderGrant={({ nativeEvent }) => {
      const direction = swipe.current?.direction;
      if (!direction) return;
      const current = { id: ++sequence.current, from: tabIndex, to: tabIndex + direction, width };
      active.current = current;
      setSlide(current);
      follow(nativeEvent.pageX);
      wave?.beginTabSwipe(current.from, current.to);
    }}
    onResponderStart={({ nativeEvent }) => { if (nativeEvent.touches.length > 1) swipe.current = null; }}
    onResponderMove={({ nativeEvent }) => { if (nativeEvent.touches.length === 1) follow(nativeEvent.pageX); }}
    onResponderRelease={({ nativeEvent }) => {
      const start = swipe.current;
      if (!start?.direction || start.index !== tabIndex) { settle(false); return; }
      const dx = nativeEvent.pageX - start.x;
      const dy = nativeEvent.pageY - start.y;
      settle(-start.direction * dx >= Math.max(swipeDistance, Math.abs(dy) * 1.5));
    }}
    onResponderTerminate={() => settle(false)}>
    <TabSlot detachInactiveScreens={false} style={{ flex: 1 }} renderFn={(descriptor, { isFocused }) => {
      const index = tabNames.indexOf(descriptor.route.name);
      return <TabPage index={index} width={width} position={position} sliding={slide?.from === index || slide?.to === index} focused={isFocused} reduced={reduced}>
        {descriptor.render()}
      </TabPage>;
    }} />
  </View>;
}
