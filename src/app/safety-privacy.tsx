import { Link, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { AccountSyncControls } from '../components/account-sync-controls';
import { AnalyticsChoice } from '../components/analytics-choice';
import { DeviceDataControls } from '../components/device-data-controls';
import { SafetyCenter } from '../components/safety-controls';
import { DocumentTheme } from '../components/theme';
import { Button, Confirm, FieldError, Screen, useTheme } from '../components/ui';
import { analyticsAvailable, isPlaytest } from '../data/analytics';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';

function Section({ title, first = false, children }: { title: string; first?: boolean; children: ReactNode }) {
  const { colors, styles } = useTheme();
  return <View style={{ gap: 10, ...(!first && { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 20 }) }}>
    <Text accessibilityRole="header" style={styles.subheading}>{title}</Text>
    {children}
  </View>;
}

function DocumentLink({ href, children }: { href: Href; children: string }) {
  const { styles } = useTheme();
  return <Link href={href} style={[styles.text, { minHeight: 44, paddingVertical: 10, textDecorationLine: 'underline' }]}>{children}</Link>;
}

function SignOut() {
  const account = useCompetitive();
  const { busy } = useStore();
  const [confirming, setConfirming] = useState(false);
  if (!account.signedIn) return null;

  return confirming ? <>
    <Confirm title="Sign out?" action="Sign out" onCancel={() => setConfirming(false)} onConfirm={async () => {
      if (await account.logout()) setConfirming(false);
    }}>Your data must sync first. Signing out clears this device’s account copy. Sign in again to restore it.</Confirm>
    <FieldError>{account.error}</FieldError>
  </> : <Button quiet disabled={busy || account.busy || !account.ready || !account.configured} onPress={() => setConfirming(true)}>Sign out</Button>;
}

export default function SafetyPrivacy() {
  return <DocumentTheme><Screen title="Safety and privacy" back backFallback="/account" showAccount={false} plain>
    <Section title="Privacy" first>
      <DocumentLink href="/privacy">Privacy policy</DocumentLink>
      <AnalyticsChoice />
    </Section>
    <Section title="Backups and sync">
      <DeviceDataControls />
      <AccountSyncControls />
    </Section>
    <Section title="Community safety">
      <DocumentLink href="/content-rules">Content rules</DocumentLink>
      <SafetyCenter />
    </Section>
    <Section title="Account">
      <SignOut />
      <DocumentLink href="/delete-account">Delete your server account</DocumentLink>
    </Section>
    <Section title="Help and terms">
      <DocumentLink href="/support">Support and privacy requests</DocumentLink>
      <DocumentLink href="/terms">Terms of use</DocumentLink>
      {analyticsAvailable && isPlaytest && <DocumentLink href="/playtest-feedback">Give playtest feedback</DocumentLink>}
    </Section>
  </Screen></DocumentTheme>;
}
