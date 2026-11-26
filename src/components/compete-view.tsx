import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { Screen, useTheme } from './ui';
import { GlassSurface } from './glass-surface';
import { CompetitionAccess } from './competition-access';
import { Communities } from './communities';
import { RankedPanel } from './ranked-panel';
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
  const switcher = <GlassSurface style={{ flexDirection: 'row', padding: 4, gap: 4, width: '100%', maxWidth: 340, alignSelf: 'center' }}>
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

  const awaitingRanked = account.signedIn && !ranked.snapshot && !ranked.error && !choice && !explicit
    && local?.snapshot?.community?.status !== 'active';
  if (awaitingRanked) return <Screen title="Compete" back={!!linkedMode}>
    {switcher}
    <ActivityIndicator accessibilityLabel="Loading rounds" color={colors.accent} />
  </Screen>;
  if (selected === 'community') return <Communities switcher={switcher} back={!!linkedMode} />;
  return <RankedPanel key={local?.account} switcher={switcher} requestedResult={result} back={!!linkedMode} />;
}
