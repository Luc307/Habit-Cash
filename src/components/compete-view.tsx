import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, Text } from 'react-native';
import { Screen, useTheme } from './ui';
import { GlassSurface } from './glass-surface';
import { CompetitionAccess } from './competition-access';
import { Communities } from './communities';
import { RankedPanel } from './ranked-panel';
import { motionEasing, useReducedMotion } from './motion';
import { useAnalyticsPreference, isPlaytest, recordAnalytics } from '../data/analytics';
import { useCompetitive } from '../data/competitive';
import { useRanked } from '../data/ranked';
import { useStore } from '../data/store';
import { preferredCompetitionMode, type CompetitionMode } from '../domain/competition-mode';
import { pendingCompetitionResult } from '../domain/competition-result';

export function CompeteView({ linkedMode }: { linkedMode?: CompetitionMode }) {
  return <CompetitionAccess back={!!linkedMode}><CompeteContent linkedMode={linkedMode} /></CompetitionAccess>;
}

function CompeteContent({ linkedMode }: { linkedMode?: CompetitionMode }) {
  const { mode, match, result } = useLocalSearchParams<{ mode?: string; match?: string; result?: string }>();
  const [choice, setChoice] = useState<CompetitionMode | null>(null);
  useFocusEffect(useCallback(() => () => setChoice(null), []));
  const account = useCompetitive();
  const ranked = useRanked();
  const { state, now } = useStore();
  const { colors } = useTheme();
  const analytics = useAnalyticsPreference();
  const focused = useIsFocused();
  const local = account.signedIn ? state?.competitive : undefined;
  const explicit = linkedMode ?? (mode === 'ranked' || mode === 'community' ? mode : null);
  const selected = choice ?? explicit ?? preferredCompetitionMode(local?.snapshot?.community, ranked.snapshot, now);
  const awaitingRanked = account.signedIn && !ranked.snapshot && !ranked.error && !choice && !explicit
    && local?.snapshot?.community?.status !== 'active';
  const nextMode = awaitingRanked ? null : selected;
  const [visibleMode, setVisibleMode] = useState(nextMode);
  const [visibility] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();
  const switching = visibleMode !== nextMode;
  const animateSwitch = !!choice && !reduced && focused;
  if (!animateSwitch && switching) setVisibleMode(nextMode);

  useLayoutEffect(() => {
    if (!animateSwitch) {
      visibility.setValue(1);
      return;
    }
    const animation = Animated.timing(visibility, {
      toValue: switching ? 0 : 1,
      duration: switching ? 110 : 180,
      easing: switching ? Easing.in(Easing.quad) : motionEasing,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && switching) setVisibleMode(nextMode);
    });
    return () => animation.stop();
  }, [animateSwitch, nextMode, switching, visibility]);

  const communityUnread = !!pendingCompetitionResult(local);
  const rankedUnread = !!(ranked.unreadMatchId || ranked.unreadResultIds.length);
  useEffect(() => {
    if (focused && isPlaytest && analytics.status === 'on') {
      recordAnalytics(selected === 'community' ? 'community_open' : 'competitive_open');
    }
  }, [focused, selected, analytics.status]);

  const select = (next: CompetitionMode) => {
    if (next === selected) return;
    setChoice(next);
    if (explicit || match || result) router.setParams({ mode: undefined, match: undefined, result: undefined });
  };
  const modes = [
    { mode: 'community', label: communityUnread ? 'Community · New' : 'Community' },
    { mode: 'ranked', label: rankedUnread ? 'Ranked · New' : 'Ranked' },
  ] as const;
  const switcher = <GlassSurface style={{ flexDirection: 'row', padding: 4, gap: 4, width: '80%', alignSelf: 'center' }}>
    {modes.map(({ mode, label }) => {
      const active = selected === mode;
      return <Pressable key={mode} accessibilityRole="radio" aria-checked={active} accessibilityState={{ checked: active }} onPress={() => select(mode)}
        style={({ pressed }) => ({
          flex: 1, minHeight: 44, borderRadius: 999, justifyContent: 'center', paddingHorizontal: 6, alignItems: 'center',
          backgroundColor: active ? `${colors.accent}20` : 'transparent', opacity: pressed ? .73 : 1,
        })}>
        <Text style={{ color: active ? colors.accent : colors.text, fontSize: 15, fontWeight: active ? '700' : '500', textAlign: 'center' }}>{label}</Text>
      </Pressable>;
    })}
  </GlassSurface>;

  return <Screen title="Compete" back={!!linkedMode} fill workspaceSpacing={20}>
    {switcher}
    <Animated.View pointerEvents={switching ? 'none' : 'auto'} aria-hidden={switching} importantForAccessibility={switching ? 'no-hide-descendants' : 'auto'}
      style={{ flexGrow: 1, opacity: visibility, transform: [{ translateY: visibility.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
      {visibleMode === 'community' ? <Communities /> : visibleMode === 'ranked'
        ? <RankedPanel key={local?.account} requestedResult={result} />
        : <ActivityIndicator accessibilityLabel="Loading rounds" color={colors.accent} />}
    </Animated.View>
  </Screen>;
}
