import { router, useLocalSearchParams } from 'expo-router';
import { Button, useTheme } from '../../components/ui';
import { CompetitionEmblem, CompetitionTab } from '../../components/competition-tab';
import { RankedPanel } from '../../components/ranked-panel';
import { useStore } from '../../data/store';
import { useCompetitive } from '../../data/competitive';

export default function Competitive() {
  const { colors } = useTheme();
  const account = useCompetitive(), { state } = useStore();
  const { match, result } = useLocalSearchParams<{ match?: string; result?: string }>();
  if (account.signedIn) return <RankedPanel key={state?.competitive?.account} requestedMatch={match} requestedResult={result} />;
  return <CompetitionTab title="Competitive" emblem={<CompetitionEmblem name="Competitive" />} summary="Three players per ranked match">
    <Button style={{ backgroundColor: colors.highlight, borderColor: colors.highlight, alignItems: 'center' }} textColor={colors.background} onPress={() => router.push('/account')}>Sign in to play</Button>
  </CompetitionTab>;
}
