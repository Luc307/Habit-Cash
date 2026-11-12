import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Copy, Divider, Screen, useTheme } from '../../components/ui';
import { RankedPanel } from '../../components/ranked-panel';
import { useStore } from '../../data/store';
import { useCompetitive } from '../../data/competitive';

export default function Competitive() {
  const { colors } = useTheme();
  const account = useCompetitive(), { state } = useStore();
  if (account.signedIn) return <RankedPanel key={state?.competitive?.account} />;
  return <Screen title="Competitive" scrollEnabled={false}><Divider tight />
    <View style={{ gap: 20, paddingVertical: 28 }}>
      <Copy>Your habits. Three players. Your league.</Copy>
      <Button style={{ backgroundColor: colors.highlight, borderColor: colors.highlight, alignItems: 'center' }} textColor={colors.background} onPress={() => router.push('/account')}>Sign in to play</Button>
    </View>
  </Screen>;
}
