import { TabList, TabTrigger, useTabsWithChildren } from 'expo-router/ui';
import { useEffect, useState } from 'react';
import { Animated, Keyboard, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePageEntrance } from '../../components/motion';
import { useFeedback } from '../../components/feedback';
import { Icon, useTheme } from '../../components/ui';
import { GlassSurface } from '../../components/glass-surface';
import { SwipePager, type TabController } from '../../components/swipe-pager';
import { useStore } from '../../data/store';
import { useCompetitive } from '../../data/competitive';
import { useRanked } from '../../data/ranked';
import { pendingCompetitionResult } from '../../domain/competition-result';

const tabs = [
  { name: 'index', title: 'Home', icon: 'Home' },
  { name: 'habits', title: 'Plan', icon: 'Habits' },
  { name: 'tracking', title: 'Progress', icon: 'Tracking' },
  { name: 'goals', title: 'Goals', icon: 'Flag' },
  { name: 'compete', title: 'Compete', icon: 'Competitive' },
] as const;

function GlassTabs({ state, navigation, scrollX, tabIndex }: TabController & { scrollX: Animated.Value; tabIndex: number }) {
  const { colors, isDark } = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  const feedback = useFeedback();
  const { state: stored } = useStore();
  const arrival = usePageEntrance(!!stored, false, 1, 138);
  // Match the static web markup until local data loads and the viewport is available.
  const width = Platform.OS === 'web' && !stored ? 320 : viewportWidth;
  const account = useCompetitive();
  const ranked = useRanked();
  const margin = Math.max(12, (width - 592) / 2);
  // Match the row's padding and gaps, including after viewport rotation.
  const tabWidth = (width - margin * 2 - 12 - (tabs.length - 1) * 2) / tabs.length;
  const position = Platform.OS === 'web' && !stored
    ? tabIndex * (tabWidth + 2)
    : scrollX.interpolate({ inputRange: [0, width * (tabs.length - 1)], outputRange: [0, (tabWidth + 2) * (tabs.length - 1)], extrapolate: 'clamp' });
  const communityReady = account.signedIn && !!pendingCompetitionResult(stored?.competitive);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null;
  return <Animated.View style={[{ position: 'absolute', zIndex: 10, left: margin, right: margin, bottom: Math.max(insets.bottom, 12), borderRadius: 38, boxShadow: isDark ? '0 8px 28px #00000055' : '0 8px 28px #1827411A' }, arrival(0)]}>
    <GlassSurface interactive style={{ borderRadius: 38, padding: 6, flexDirection: 'row', gap: 2 }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: tabWidth, borderRadius: 30, borderCurve: 'continuous', borderWidth: 1, borderColor: '#FFFFFF33', backgroundColor: colors.selected, transform: [{ translateX: position }] }} />
      {tabs.map(({ name, title, icon }) => {
        const route = state.routes.find(route => route.name === name);
        if (!route) return null;
        const selected = route.key === state.routes[state.index]?.key;
        const tint = selected ? colors.accent : colors.secondary;
        const resultsReady = route.name === 'compete' ? ranked.unreadResultIds.length + Number(communityReady) : 0;
        const matchReady = route.name === 'compete' && !!ranked.unreadMatchId;
        const unread = resultsReady + Number(matchReady);
        const notice = [resultsReady ? 'results ready' : '', matchReady ? 'opponents found' : ''].filter(Boolean).join(', ');
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={unread ? `${title}, ${notice}` : title} accessibilityState={{ selected }} aria-selected={selected}
          onPress={() => {
            feedback('tap');
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) return;
            if (!selected) navigation.navigate(route.name, route.name === 'compete' ? undefined : route.params);
          }}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, borderRadius: 31, justifyContent: 'center', alignItems: 'center', gap: 5, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent', opacity: pressed ? .75 : 1, overflow: 'hidden' })}>
          <Icon name={icon} color={tint} size={23} />
          {unread > 0 && <View accessible={false} style={{ position: 'absolute', top: 2, right: 5, minWidth: 18, paddingHorizontal: 3, height: 18, borderRadius: 9, backgroundColor: colors.selected, alignItems: 'center', justifyContent: 'center', zIndex: 2 }}><Text style={{ color: colors.accent, fontSize: 11, lineHeight: 14, fontWeight: '700' }}>{unread > 9 ? '9+' : unread}</Text></View>}
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: tint, zIndex: 1, fontSize: tabWidth < 56 ? 9 : width < 400 ? 10 : 12, fontWeight: '500' }}>{title}</Text>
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
  const { NavigationContent, state } = controller;
  const { width } = useWindowDimensions();
  const tabIndex = Math.max(0, tabs.findIndex(tab => tab.name === state.routes[state.index]?.name));
  const [scrollX] = useState(() => new Animated.Value(tabIndex * width));
  const { colors } = useTheme();
  return <NavigationContent><View style={{ flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: colors.background }}>
    <SwipePager tabIndex={tabIndex} width={width} scrollX={scrollX} />
    <GlassTabs {...controller} scrollX={scrollX} tabIndex={tabIndex} />
  </View></NavigationContent>;
}
