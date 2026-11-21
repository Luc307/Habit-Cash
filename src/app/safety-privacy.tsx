import { router } from 'expo-router';
import { View } from 'react-native';
import { AnalyticsChoice } from '../components/analytics-choice';
import { Button, Copy, Heading, Screen, useTheme } from '../components/ui';
import { SafetyCenter } from '../components/safety-controls';
import { DeviceDataControls } from '../components/device-data-controls';
import { AccountSyncControls } from '../components/account-sync-controls';
import { DocumentTheme } from '../components/theme';
import type { ReactNode } from 'react';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ gap: 12, borderBottomWidth: 1, borderBottomColor: colors.divider, paddingBottom: 24 }}>
    <Heading>{title}</Heading>
    {children}
  </View>;
}

export default function SafetyPrivacy() {
  return <DocumentTheme><Screen title="Safety and privacy" back backFallback="/account" showAccount={false} plain>
    <Section title="Privacy">
      <Copy>Tracking works on this device. Sign in to sync your data across devices. Your personal goal stays private to your account.</Copy>
      <Button quiet onPress={() => router.push('/privacy')}>Privacy policy</Button>
      <AnalyticsChoice />
    </Section>
    <Section title="Your data">
      <Copy>Back up your habits, goals and history. Export a copy before importing or clearing data.</Copy>
      <DeviceDataControls />
      <AccountSyncControls />
    </Section>
    <Section title="Safety">
      <Button quiet onPress={() => router.push('/content-rules')}>Content rules</Button>
      <SafetyCenter />
    </Section>
    <Section title="Account security">
      <Copy>Keep your password private. Habit Cash has no password reset.</Copy>
      <Button quiet onPress={() => router.push('/delete-account')}>Delete your server account</Button>
    </Section>
    <View style={{ gap: 12 }}>
      <Heading>Help and terms</Heading>
      <Button quiet onPress={() => router.push('/terms')}>Terms of use</Button>
      <Button quiet onPress={() => router.push('/support')}>Support and privacy requests</Button>
    </View>
  </Screen></DocumentTheme>;
}
