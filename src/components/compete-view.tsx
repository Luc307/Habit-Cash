import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, Screen, useTheme } from './ui';
import { Communities } from './communities';
import { CompetitionEmblem, CompetitionTab } from './competition-tab';
import { RankedPanel } from './ranked-panel';
import { useAnalyticsPreference, isPlaytest, recordAnalytics } from '../data/analytics';
import { useCompetitive } from '../data/competitive';
import { useRanked } from '../data/ranked';
import { useStore } from '../data/store';
import { preferredCompetitionMode, type CompetitionMode } from '../domain/competition-mode';
import { pendingCompetitionResult } from '../domain/competition-result';

export function CompeteView({ linkedMode }: { linkedMode?: CompetitionMode }) {
  const { mode, match, result } = useLocalSearchParams<{ mode?: string; match?: string; result?: string }>();
  const [choice, setChoice] = useState<CompetitionMode | null>(null);
  useFocusEffect(useCallback(() => () => setChoice(null), []));
  const account = useCompetitive();
  const ranked = useRanked();
  const { state, now } = useStore();
  const { colors, styles } = useTheme();
  const analytics = useAnalyticsPreference();
  const focused = useIsFocused();
  const local = account.signedIn ? state?.competitive : undefined;
  const explicit = linkedMode ?? (mode === 'ranked' || mode === 'community' ? mode : null);
  const selected = choice ?? explicit ?? preferredCompetitionMode(local?.snapshot?.community, ranked.snapshot, now);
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
  const switcher = <View style={[styles.row, { flexWrap: 'nowrap' }]}>
    <Button style={{ flex: 1, paddingHorizontal: 8, alignItems: 'center' }} selected={selected === 'community'} onPress={() => select('community')}>
      {communityUnread ? 'Community · New' : 'Community'}
    </Button>
    <Button style={{ flex: 1, paddingHorizontal: 8, alignItems: 'center' }} selected={selected === 'ranked'} onPress={() => select('ranked')}>
      {rankedUnread ? 'Ranked · New' : 'Ranked'}
    </Button>
  </View>;

  const awaitingRanked = account.signedIn && !ranked.snapshot && !ranked.error && !choice && !explicit
    && local?.snapshot?.community?.status !== 'active';
  if (!account.ready || awaitingRanked) return <Screen title="Compete" back={!!linkedMode}>
    {switcher}
    <ActivityIndicator accessibilityLabel="Loading rounds" color={colors.accent} />
  </Screen>;
  if (selected === 'community') return <Communities switcher={switcher} back={!!linkedMode} />;
  if (account.signedIn) return <RankedPanel key={local?.account} switcher={switcher} requestedResult={result} back={!!linkedMode} />;
  return <CompetitionTab title="Compete" switcher={switcher} back={!!linkedMode} emblem={<CompetitionEmblem name="Competitive" />} summary="Three players per ranked match">
    <Button onPress={() => router.push('/account')}>Sign in to play</Button>
  </CompetitionTab>;
}
