import { TabSlot, type useTabsWithChildren } from 'expo-router/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from 'react-native';
import { PageEntranceEnabled, useReducedMotion } from './motion';
import { PagerGestureContext } from './pager-gestures';
import { boundedPageIndex, boundedPageOffset } from '../domain/gestures';

export type TabController = Pick<ReturnType<typeof useTabsWithChildren>, 'state' | 'navigation' | 'descriptors'>;

export function SwipePager({ state, navigation, width, scrollX }: TabController & { width: number; scrollX: Animated.Value }) {
  const reduced = useReducedMotion();
  const pager = useRef<ScrollView>(null);
  const [enabled, setEnabled] = useState(true);
  const offset = useRef(0);
  const touching = useRef(false);
  const settling = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousWidth = useRef<number | null>(null);
  const commit = useCallback(() => {
    if (touching.current) return;
    const index = boundedPageIndex(offset.current, width, state.routes.length);
    if (index !== state.index) {
      const route = state.routes[index];
      navigation.navigate(route.name, route.params);
    }
  }, [navigation, state.index, state.routes, width]);
  const scheduleCommit = useCallback(() => {
    if (settling.current) clearTimeout(settling.current);
    settling.current = setTimeout(commit, 120);
  }, [commit]);
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.x;
    scheduleCommit();
  }, [scheduleCommit]);
  // Animated.event stores the listener for scroll events; it never invokes it during render.
  // eslint-disable-next-line react-hooks/refs
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: Platform.OS !== 'web', listener: handleScroll });
  useEffect(() => {
    if (settling.current) clearTimeout(settling.current);
    const resized = previousWidth.current !== width;
    previousWidth.current = width;
    const target = state.index * width;
    if (resized || Math.abs(offset.current - target) > 1) {
      pager.current?.scrollTo({ x: target, animated: !reduced && !resized });
    }
    return () => { if (settling.current) clearTimeout(settling.current); };
  }, [state.index, width, reduced]);

  // Browsers already page touch/trackpad input. Add mouse dragging without capturing controls.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = pager.current?.getScrollableNode() as HTMLElement | undefined;
    if (!node?.addEventListener) return;
    let start: { x: number; y: number; offset: number; dragging: boolean } | null = null;
    const down = (event: PointerEvent) => {
      touching.current = true;
      if (event.pointerType !== 'mouse' || event.button !== 0 ||
        (event.target as HTMLElement).closest('[role="button"],input,textarea,a,[data-testid="pager-gesture"]')) return;
      start = { x: event.clientX, y: event.clientY, offset: node.scrollLeft, dragging: false };
    };
    const move = (event: PointerEvent) => {
      if (!start) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!start.dragging) {
        if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { start = null; return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        start.dragging = true;
        node.setPointerCapture(event.pointerId);
        node.style.scrollSnapType = 'none';
      }
      event.preventDefault();
      node.scrollLeft = boundedPageOffset(start.offset - dx, width, state.routes.length);
    };
    const finish = (event: PointerEvent) => {
      touching.current = false;
      scheduleCommit();
      if (!start) return;
      const gesture = start; start = null;
      if (!gesture.dragging) return;
      const dx = event.clientX - gesture.x;
      const direction = event.type !== 'pointercancel' && Math.abs(dx) > Math.min(80, width * .2) ? dx < 0 ? 1 : -1 : 0;
      const index = boundedPageIndex(gesture.offset + direction * width, width, state.routes.length);
      node.style.scrollSnapType = 'x mandatory';
      const route = state.routes[index];
      if (index !== state.index) navigation.navigate(route.name, route.params);
      else pager.current?.scrollTo({ x: index * width, animated: !reduced });
    };
    node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish); window.addEventListener('pointercancel', finish);
    return () => {
      node.style.scrollSnapType = 'x mandatory';
      node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish); window.removeEventListener('pointercancel', finish);
    };
  }, [navigation, reduced, scheduleCommit, state.index, state.routes, width]);

  return <PagerGestureContext.Provider value={setEnabled}><PageEntranceEnabled.Provider value={false}>
    <Animated.ScrollView ref={pager} horizontal pagingEnabled={Platform.OS !== 'web'} directionalLockEnabled nestedScrollEnabled
      scrollEnabled={enabled} showsHorizontalScrollIndicator={false} bounces={false} alwaysBounceHorizontal={false} overScrollMode="never" decelerationRate="fast"
      disableIntervalMomentum contentOffset={{ x: state.index * width, y: 0 }} scrollEventThrottle={16}
      contentContainerStyle={{ height: '100%' }}
      style={[{ flex: 1, minHeight: 0 }, Platform.OS === 'web' && { scrollSnapType: 'x mandatory', overscrollBehaviorX: 'none' } as ViewStyle]} keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      onScrollBeginDrag={() => { touching.current = true; }}
      onScrollEndDrag={() => { touching.current = false; scheduleCommit(); }} onMomentumScrollEnd={commit}>
      <TabSlot detachInactiveScreens={false} style={{ flexDirection: 'row', height: '100%', width: width * state.routes.length }} renderFn={(descriptor, { isFocused }) =>
        <View key={descriptor.route.key} style={[{ width, height: '100%' }, Platform.OS === 'web' && { scrollSnapAlign: 'start', scrollSnapStop: 'always' } as ViewStyle]} accessibilityElementsHidden={!isFocused}
          importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'} aria-hidden={!isFocused}>
          {descriptor.render()}
        </View>} />
    </Animated.ScrollView>
  </PageEntranceEnabled.Provider></PagerGestureContext.Provider>;
}
