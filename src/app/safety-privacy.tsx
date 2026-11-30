import { Link, type Href } from 'expo-router';
import { Text, View } from 'react-native';
import { AccountSyncControls, RemovePreviousAccount } from '../components/account-sync-controls';
import { AccountSessionActions } from '../components/account-session-actions';
import { DeviceDataControls } from '../components/device-data-controls';
import { SafetyCenter } from '../components/safety-controls';
import { DocumentTheme } from '../components/theme';
import { Copy, FieldError, Screen, useTheme } from '../components/ui';
import { analyticsAvailable, isPlaytest } from '../data/analytics';
import { useCompetitive } from '../data/competitive';

function DocumentLink({ href, children }: { href: Href; children: string }) {
  const { styles } = useTheme();
  return <Link href={href} style={[styles.text, { minHeight: 44, paddingVertical: 10, textDecorationLine: 'underline' }]}>{children}</Link>;
}

export default function SafetyPrivacy() {
  return <DocumentTheme><Screen title="Safety and privacy" back backFallback="/account">
    <PrivacyContent />
  </Screen></DocumentTheme>;
}

function PrivacyContent() {
  const { colors, styles } = useTheme();
  const account = useCompetitive();
  return <>
    <View style={{ gap: 20 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Your data</Text>
        <Copy>Tracking stays on this device unless you sign in to sync it. Deleting your account permanently removes your server account and synced data. Export a backup first to keep a copy.</Copy>
        <DocumentLink href="/privacy">Privacy policy</DocumentLink>
      </View>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Community safety</Text>
        <Copy>Safety reports go privately to moderation. Blocking hides shared content between you and the other player.</Copy>
        <DocumentLink href="/content-rules">Content rules</DocumentLink>
      </View>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Help and terms</Text>
        <DocumentLink href="/terms">Terms of use</DocumentLink>
        <DocumentLink href="/settings">App information</DocumentLink>
      </View>
    </View>
    <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.empty, padding: 16, gap: 24 }}>
      <Text accessibilityRole="header" style={styles.heading}>Actions</Text>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Backups and sync</Text>
        <DeviceDataControls />
        <AccountSyncControls />
      </View>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Reporting and support</Text>
        <SafetyCenter />
        <DocumentLink href="/support">Support and privacy requests</DocumentLink>
        {analyticsAvailable && isPlaytest && <DocumentLink href="/playtest-feedback">Give playtest feedback</DocumentLink>}
      </View>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Account access</Text>
        {!account.signedIn && <FieldError>{account.error}</FieldError>}
        <RemovePreviousAccount />
        <AccountSessionActions />
      </View>
    </View>
  </>;
}
