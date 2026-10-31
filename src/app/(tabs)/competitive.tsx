import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Copy, Divider, Screen } from '../../components/ui';
import { RankedPanel } from '../../components/ranked-panel';
import { useStore } from '../../data/store';
import { useCompetitive } from '../../data/competitive';

export default function Competitive() {
  const account = useCompetitive(), { state } = useStore();
  return <Screen title="Competitive"><Divider tight />
    {account.signedIn ? <RankedPanel key={state?.competitive?.account} /> : <View style={{ gap: 20, paddingVertical: 28 }}>
      <Copy>Your habits. Three players. Your league.</Copy>
      <Button onPress={() => router.push('/account')}>Sign in to play</Button>
    </View>}
  </Screen>;
}
