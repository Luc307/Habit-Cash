import { TabList, TabTrigger, useTabsWithChildren } from 'expo-router/ui';
import { useContext, useEffect, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePageEntrance } from '../../components/motion';
import { useFeedback } from '../../components/feedback';
import { Icon, tabBarGutter, useTheme } from '../../components/ui';
import { glassInk, glassWhite, GlassSurface } from '../../components/glass-surface';
import { SwipePager, type TabController } from '../../components/swipe-pager';
import { WaveLayout } from '../../components/wave-seam';
import { useStore } from '../../data/store';
import { useCompetitive } from '../../data/competitive';
import { useRanked } from '../../data/ranked';
import { pendingCompetitionResult } from '../../domain/competition-result';

const tabs = [
  { name: 'index', title: 'Home', icon: 'Home' },
  { name: 'habits', title: 'Plan', icon: 'Plan' },
  { name: 'tracking', title: 'Progress', icon: 'Tracking' },
  { name: 'goals', title: 'Goals', icon: 'Goals' },
  { name: 'compete', title: 'Compete', icon: 'Competitive' },
] as const;

const tabNames = tabs.map(tab => tab.name);

type TabRoute = TabController['state']['routes'][number];

function GlassTabs({ state, navigation, position, tabIndex, onTabPress }: TabController & {
  position: SharedValue<number>; tabIndex: number; onTabPress: (route: TabRoute) => boolean;
}) {
  const { colors, isDark } = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  const { state: stored } = useStore();
  const arrival = usePageEntrance(!!stored, 1, 170);
  // Match the static web markup until local data loads and the viewport is available.
  const width = Platform.OS === 'web' && !stored ? 320 : viewportWidth;
  const account = useCompetitive();
  const ranked = useRanked();
  const padding = 4;
  const gap = 2;
  const safeWidth = width - insets.left - insets.right;
  const margin = Math.max(12, (safeWidth - 426) / 2);
  // Match the row's padding and gaps, including after viewport rotation.
  const tabWidth = (safeWidth - margin * 2 - padding * 2 - (tabs.length - 1) * gap) / tabs.length;
  const staticWeb = Platform.OS === 'web' && !stored;
  const markerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(0, Math.min(tabs.length - 1, position.value)) * (tabWidth + gap) }],
  }));
  const communityReady = account.signedIn && !!pendingCompetitionResult(stored?.competitive);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null;
  return <Animated.View accessibilityRole="tablist" accessibilityLabel="Main navigation" style={[{
    position: 'absolute', zIndex: 10, left: insets.left + margin, right: insets.right + margin, bottom: insets.bottom + tabBarGutter,
    borderRadius: 32, boxShadow: '0 8px 22px #00000026',
  }, arrival(0)]}>
    <GlassSurface interactive style={{ borderRadius: 32, padding, flexDirection: 'row', gap }}>
      <Reanimated.View pointerEvents="none" style={[{ position: 'absolute', left: padding, top: padding, bottom: padding, width: tabWidth, borderRadius: 25, borderCurve: 'continuous', backgroundColor: `${colors.accent}20`, borderWidth: 1, borderColor: `${colors.accent}33` }, staticWeb ? { transform: [{ translateX: tabIndex * (tabWidth + gap) }] } : markerStyle]} />
      {tabs.map(({ name, title, icon }) => {
        const route = state.routes.find(route => route.name === name);
        if (!route) return null;
        const selected = route.key === state.routes[state.index]?.key;
        const tint = selected ? colors.accent : isDark ? glassWhite : glassInk;
        const resultsReady = route.name === 'compete' ? ranked.unreadResultIds.length + Number(communityReady) : 0;
        const matchReady = route.name === 'compete' && !!ranked.unreadMatchId;
        const unread = resultsReady + Number(matchReady);
        const notice = [resultsReady ? 'results ready' : '', matchReady ? 'opponents found' : ''].filter(Boolean).join(', ');
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={unread ? `${title}, ${notice}` : title} accessibilityState={{ selected }} aria-selected={selected}
          onPress={() => onTabPress(route)}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 51, borderRadius: 25, gap: 2, justifyContent: 'center', alignItems: 'center', opacity: pressed ? .76 : 1, transform: [{ scale: pressed ? .94 : 1 }] })}>
          <Icon name={icon} color={tint} size={21} />
          <Text aria-hidden numberOfLines={1} style={{ color: tint, fontSize: 10, fontWeight: selected ? '700' : '600' }}>{title}</Text>
          {unread > 0 && <View accessible={false} style={{ position: 'absolute', top: 2, right: 5, minWidth: 18, paddingHorizontal: 3, height: 18, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', zIndex: 2 }}><Text style={{ color: isDark ? glassInk : glassWhite, fontSize: 11, lineHeight: 14, fontWeight: '700' }}>{unread > 9 ? '9+' : unread}</Text></View>}
        </Pressable>;
      })}
    </GlassSurface>
  </Animated.View>;
}
export default function TabLayout() {
  const controller = useTabsWithChildren({ children: <TabList>
    <TabTrigger name="index" href="/" /><TabTrigger name="habits" href="/habits" />
    <TabTrigger name="tracking" href="/tracking" /><TabTrigger name="goals" href="/goals" /><TabTrigger name="compete" href="/compete" />
  </TabList> });
  const { NavigationContent, state, navigation } = controller;
  const feedback = useFeedback();
  const { width } = useWindowDimensions();
  const tabIndex = Math.max(0, tabs.findIndex(tab => tab.name === state.routes[state.index]?.name));
  const localPosition = useSharedValue(tabIndex);
  const position = useContext(WaveLayout)?.tabPosition ?? localPosition;
  const pressTab = (route: TabRoute) => {
    feedback('tap');
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (event.defaultPrevented || route.key === state.routes[state.index]?.key) return false;
    navigation.navigate(route.name, route.name === 'compete' ? undefined : route.params);
    return true;
  };
  return <NavigationContent><View style={{ flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: 'transparent' }}>
    <SwipePager tabIndex={tabIndex} tabNames={tabNames} width={width} position={position} onSwipe={index => {
      const route = state.routes.find(route => route.name === tabs[index]?.name);
      return route ? pressTab(route) : false;
    }} />
    <GlassTabs {...controller} position={position} tabIndex={tabIndex} onTabPress={pressTab} />
  </View></NavigationContent>;
}
