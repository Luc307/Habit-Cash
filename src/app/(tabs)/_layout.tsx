import { TabList, TabTrigger, useTabsWithChildren } from 'expo-router/ui';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { liveCompetitionResult, pendingCompetitionResult } from '../../domain/competition-result';

function GlassTabs({ state, navigation, scrollX }: TabController & { scrollX: Animated.Value }) {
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
  const tabWidth = (width - margin * 2 - 12 - (state.routes.length - 1) * 2) / state.routes.length;
  const position = Platform.OS === 'web' && !stored
    ? state.index * (tabWidth + 2)
    : scrollX.interpolate({ inputRange: [0, width * (state.routes.length - 1)], outputRange: [0, (tabWidth + 2) * (state.routes.length - 1)], extrapolate: 'clamp' });
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null;
  return <Animated.View style={[{ position: 'absolute', zIndex: 10, left: margin, right: margin, bottom: Math.max(insets.bottom, 12), borderRadius: 38, boxShadow: isDark ? '0 8px 28px #00000055' : '0 8px 28px #1827411A' }, arrival(0)]}>
    <GlassSurface interactive style={{ borderRadius: 38, padding: 6, flexDirection: 'row', gap: 2 }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 6, top: 6, bottom: 6, width: tabWidth, borderRadius: 30, borderCurve: 'continuous', borderWidth: 1, borderColor: '#FFFFFF33', backgroundColor: colors.selected, transform: [{ translateX: position }] }} />
      {state.routes.map((route, index) => {
        const selected = index === state.index;
        const title = ['Home', 'Habits', 'Tracking', 'Community', 'Competitive'][index];
        const tint = selected ? colors.accent : colors.secondary;
        const resultsReady = route.name === 'competitive' ? ranked.unreadResultIds.length : 0;
        const matchReady = route.name === 'competitive' && !!ranked.unreadMatchId;
        const unread = resultsReady + Number(matchReady);
        const notice = [resultsReady ? 'results ready' : '', matchReady ? 'opponents found' : ''].filter(Boolean).join(', ');
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={unread ? `${title}, ${notice}` : title} accessibilityState={{ selected }} aria-selected={selected}
          onPress={() => {
            feedback('tap');
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (event.defaultPrevented) return;
            const result = route.name === 'communities' && account.ready && account.signedIn ? pendingCompetitionResult(stored?.competitive) : null;
            if (result) { router.push({ pathname: '/competition-finished', params: { id: result } }); return; }
            if (!selected) navigation.navigate(route.name, route.params);
          }}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, borderRadius: 31, justifyContent: 'center', alignItems: 'center', gap: 5, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent', opacity: pressed ? .75 : 1, overflow: 'hidden' })}>
          <Icon name={title} color={tint} size={23} />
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
    <TabTrigger name="tracking" href="/tracking" /><TabTrigger name="communities" href="/communities" /><TabTrigger name="competitive" href="/competitive" />
  </TabList> });
  const { NavigationContent, state } = controller;
  const { state: stored } = useStore();
  const account = useCompetitive();
  const pathname = usePathname();
  const watchingRound = useRef<string | null>(null);
  const competitiveVisible = state.routes[state.index]?.name === 'communities' && pathname === '/communities';
  const local = stored?.competitive;
  useEffect(() => {
    const visible = competitiveVisible && account.ready && account.signedIn;
    const result = liveCompetitionResult(local, watchingRound.current, visible);
    // Track only a round the user actually viewed, never offscreen pager mounts.
    watchingRound.current = visible && local?.snapshot?.community?.status === 'active' ? local.snapshot.community.id : null;
    if (result) router.push({ pathname: '/competition-finished', params: { id: result } });
  }, [competitiveVisible, account.ready, account.signedIn, local]);
  const { width } = useWindowDimensions();
  const [scrollX] = useState(() => new Animated.Value(state.index * width));
  const { colors } = useTheme();
  return <NavigationContent><View style={{ flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: colors.background }}>
    <SwipePager {...controller} width={width} scrollX={scrollX} />
    <GlassTabs {...controller} scrollX={scrollX} />
  </View></NavigationContent>;
}
