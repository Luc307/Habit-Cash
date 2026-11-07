import { Link } from 'expo-router';
import { LegalDocument, SupportLink } from '../components/legal-document';
import { useTheme } from '../components/ui';

export default function Support() {
  const { colors } = useTheme();
  return <LegalDocument title="Support" sections={[
    { title: 'Contact Luc Klein', text: 'For help, privacy requests or abusive-content reports, email the address below. Include your app version, device type and a description. For content reports, include the player name, match and evidence identifiers or a screenshot when safe. Do not send your password or a full private backup.' },
    { title: 'Saving and sync', text: 'If saving fails, keep the app open and retry. Export a backup before clearing storage, importing another backup or resolving a device conflict. Offline mobile tracking stays on the device until it can sync. The web app needs a connection to start after it has been closed.' },
    { title: 'Account access', text: 'Account names are case-insensitive. There is no password recovery. Signing out clears this device’s account copy after synchronization. Deleting local tracking data does not delete the server account.' },
  ]}>
    <Link href="/content-rules" style={{ color: colors.text, minHeight: 48, paddingVertical: 14 }}>Content rules, reporting and blocking</Link>
    <SupportLink />
    <Link href="/delete-account" style={{ color: colors.text, textDecorationLine: 'underline', minHeight: 48, paddingVertical: 14 }}>Delete your account and data</Link>
  </LegalDocument>;
}
