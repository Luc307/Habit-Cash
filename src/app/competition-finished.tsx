import { router, useLocalSearchParams } from 'expo-router';
import { CompetitionCutscene } from '../components/competition-cutscene';
import { CompetitiveChart } from '../components/competitive-chart';
import { Button, Copy, Screen } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';

export default function CompetitionFinished() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useCompetitive();
  const { state, update } = useStore();
  const snapshot = state?.competitive?.snapshot;
  const community = snapshot?.latestResult;
  if (!account.ready) return <Screen back title="Competition finished"><Copy>Loading results…</Copy></Screen>;
  if (!account.signedIn) return <Screen back title="Competition finished"><Copy>Sign in to view your results.</Copy><Button onPress={() => router.push('/account')}>Sign in</Button></Screen>;
  if (!community || community.id !== id || community.status !== 'finished') return <Screen back title="Competition finished"><Copy>These results are no longer saved on this device.</Copy><Button onPress={() => router.replace('/competitive')}>Back to competitive</Button></Screen>;
  const exit = async () => {
    const saved = await update(s => {
      const local = s.competitive;
      if (local?.account !== snapshot.user.id) return;
      local.dismissedResults = [...new Set([...(local.dismissedResults ?? []), community.id])];
    });
    if (saved) router.replace('/competitive');
    return saved;
  };
  return <CompetitionCutscene key={community.id} community={community} userId={snapshot.user.id} effects={snapshot.effects} onFinish={exit}>
    <CompetitiveChart community={community} localUserId={snapshot.user.id} zone={state?.zone || 'UTC'} growthOnly />
    {account.offline && <Copy small>Offline. Showing saved final results.</Copy>}
  </CompetitionCutscene>;
}
