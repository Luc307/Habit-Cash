import { Link, type Href } from 'expo-router';
import { type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { AccountSyncControls } from '../components/account-sync-controls';
import { AccountSessionActions } from '../components/account-session-actions';
import { DeviceDataControls } from '../components/device-data-controls';
import { SafetyCenter } from '../components/safety-controls';
import { DocumentTheme } from '../components/theme';
import { Screen, useTheme } from '../components/ui';
import { analyticsAvailable, isPlaytest } from '../data/analytics';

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

export default function SafetyPrivacy() {
  return <DocumentTheme><Screen title="Safety and privacy" back backFallback="/account">
    <Section title="Your data" first>
      <DeviceDataControls />
      <AccountSyncControls />
      <DocumentLink href="/privacy">Privacy policy</DocumentLink>
    </Section>
    <Section title="Community safety">
      <DocumentLink href="/content-rules">Content rules</DocumentLink>
      <SafetyCenter />
    </Section>
    <Section title="Help and terms">
      <DocumentLink href="/support">Support and privacy requests</DocumentLink>
      <DocumentLink href="/terms">Terms of use</DocumentLink>
      <DocumentLink href="/settings">App information</DocumentLink>
      {analyticsAvailable && isPlaytest && <DocumentLink href="/playtest-feedback">Give playtest feedback</DocumentLink>}
    </Section>
    <Section title="Account access">
      <AccountSessionActions />
      <DocumentLink href="/delete-account">What happens when you delete your account</DocumentLink>
    </Section>
  </Screen></DocumentTheme>;
}
