import { router } from 'expo-router';
import { View } from 'react-native';
import { AnalyticsChoice } from '../components/analytics-choice';
import { Button, Divider, Heading, Screen } from '../components/ui';
import { SafetyCenter } from '../components/safety-controls';
import { DeviceDataControls } from '../components/device-data-controls';

export default function SafetyPrivacy() {
  return <Screen title="Safety and privacy" back showAccount={false} plain>
    <SafetyCenter />
    <Divider />
    <DeviceDataControls />
    <Button quiet onPress={() => router.push('/delete-account')}>Delete your server account</Button>
    <AnalyticsChoice />
    <Divider />
    <View style={{ gap: 12 }}>
      <Heading>Policies and support</Heading>
      <Button quiet onPress={() => router.push('/privacy')}>Privacy policy</Button>
      <Button quiet onPress={() => router.push('/content-rules')}>Content rules</Button>
      <Button quiet onPress={() => router.push('/terms')}>Terms of use</Button>
      <Button quiet onPress={() => router.push('/support')}>Support and privacy requests</Button>
    </View>
  </Screen>;
}
