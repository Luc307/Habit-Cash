import { router, useLocalSearchParams } from 'expo-router';
import { CommunityPanel } from '../components/community-panel';
import { Button, Copy, Heading, Screen } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { competitionOutcome } from '../domain/competition-result';

export default function CompetitionFinished() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useCompetitive();
  const { state } = useStore();
  const snapshot = state?.competitive?.snapshot;
  const community = snapshot?.latestResult;
  if (!account.ready) return <Screen back title="Competition finished"><Copy>Loading results…</Copy></Screen>;
  if (!account.signedIn) return <Screen back title="Competition finished"><Copy>Sign in to view your results.</Copy><Button onPress={() => router.push('/account')}>Sign in</Button></Screen>;
  if (!community || community.id !== id || community.status !== 'finished') return <Screen back title="Competition finished"><Copy>These results are no longer saved on this device.</Copy><Button onPress={() => router.replace('/competitive')}>Back to competitive</Button></Screen>;
  return <Screen back title="Competition finished">
    <Heading>{competitionOutcome(community, snapshot.user.id)}</Heading>
    <Copy small>{community.duration}-day round{community.endsAt !== null ? ` · Finished ${new Intl.DateTimeFormat('en-US', { timeZone: state?.zone || 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(community.endsAt)}` : ''}</Copy>
    <CommunityPanel community={community} />
    {account.offline && <Copy small>Offline. Showing saved final results.</Copy>}
    <Button onPress={() => router.canGoBack() ? router.back() : router.replace('/competitive')}>Back to competitive</Button>
  </Screen>;
}
