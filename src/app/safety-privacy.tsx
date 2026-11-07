import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Copy, Divider, Heading, Screen } from '../components/ui';
import { SafetyCenter } from '../components/safety-controls';
import { DeviceDataControls } from '../components/device-data-controls';
import { SupportLink } from '../components/legal-document';
import { privacyNotice } from '../domain/privacy-notice';

export default function SafetyPrivacy() {
  return <Screen title="Safety and privacy" back showAccount={false} plain>
    <Copy>Your information, sharing choices and safety controls in one place.</Copy>
    <Divider />
    <SafetyCenter />
    <Divider />
    <DeviceDataControls />
    <Button quiet onPress={() => router.push('/delete-account')}>Delete your server account</Button>
    <Divider />
    <Heading>Privacy policy</Heading>
    <Copy small>Updated November 6, 2026</Copy>
    {privacyNotice.map(section => <View key={section.title} style={{ gap: 8, marginTop: 20 }}><Heading>{section.title}</Heading><Copy>{section.text}</Copy></View>)}
    <Divider />
    <Heading>Content rules</Heading>
    <Copy>Share your own work or objects only. Keep faces, addresses, school details, private documents, health information and sensitive habit names out of photos. Never upload illegal, sexual, abusive, exploitative or dangerous content. Do not ask other players for personal details or off-app contact.</Copy>
    <Copy>Reports go privately to Luc Klein for review. Scoring flags remain separate. Blocking hides shared content in both directions, prevents future ranked matches and cancels a shared unfinished ranked match without rating penalties. Removed photos cannot be restored by reversing scoring flags.</Copy>
    <Copy>For urgent safety concerns or appeals, contact support. Include the player or match identifier, not the harmful image. Do not download or forward suspected illegal material. For immediate danger contact local emergency services; the app is not an emergency service.</Copy>
    <Button quiet onPress={() => router.push('/content-rules')}>Read full content rules</Button>
    <Button quiet onPress={() => router.push('/terms')}>Terms of use</Button>
    <Button quiet onPress={() => router.push('/support')}>Support and privacy requests</Button>
    <SupportLink subject="2027 Tracker privacy or safety request" />
  </Screen>;
}
