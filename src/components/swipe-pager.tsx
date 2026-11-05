import { TabSlot, type useTabsWithChildren } from 'expo-router/ui';
import { useEffect } from 'react';
import { Animated, Platform, View } from 'react-native';
import { PageEntranceEnabled, useReducedMotion } from './motion';

export type TabController = Pick<ReturnType<typeof useTabsWithChildren>, 'state' | 'navigation' | 'descriptors'>;

/** Navigation buttons own tab changes; nested horizontal controls keep their gestures. */
export function SwipePager({ state, width, scrollX }: TabController & { width: number; scrollX: Animated.Value }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const animation = reduced
      ? Animated.timing(scrollX, { toValue: state.index * width, duration: 0, useNativeDriver: Platform.OS !== 'web' })
      : Animated.spring(scrollX, { toValue: state.index * width, stiffness: 320, damping: 30, mass: .8, overshootClamping: true, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [state.index, width, scrollX, reduced]);
  return <PageEntranceEnabled.Provider value={false}>
    <TabSlot detachInactiveScreens={false} style={{ flex: 1 }} renderFn={(descriptor, { isFocused }) =>
      <View key={descriptor.route.key} style={{ flex: 1, display: isFocused ? 'flex' : 'none' }} accessibilityElementsHidden={!isFocused}
        importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'} aria-hidden={!isFocused}>
        {descriptor.render()}
      </View>} />
  </PageEntranceEnabled.Provider>;
}
