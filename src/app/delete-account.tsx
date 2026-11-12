import { router } from 'expo-router';
import { LegalDocument, SupportLink } from '../components/legal-document';
import { Button } from '../components/ui';

export default function DeleteAccount() {
  return <LegalDocument title="Delete account" sections={[
    { title: 'Delete without the mobile app', text: 'Habit Cash accounts can be deleted here in your browser. Open Your account below, sign in with your account name and password, then choose Delete account and confirm Delete account permanently. You do not need to reinstall the mobile app.' },
    { title: 'What gets deleted', text: 'Deletion removes your account, synced plans and history, profile picture, session access, submitted photos, photo votes and notification tokens. Unfinished ranked matches are cancelled. Historical competition records may retain an internal participant identifier and results. Server backups may retain deleted data for up to 30 days. Other devices and your exported files keep offline copies until you remove them there.' },
    { title: 'Before deleting', text: 'Export a backup if you want a copy. Deletion is permanent. Leaving an active Community round applies its normal leave rules. To remove only local tracking data, use Settings instead; that does not delete the account.' },
    { title: 'Cannot sign in?', text: 'Email Luc Klein using the link below to request help with deletion. Include your account name, never your password. Ownership verification is required before account data can be removed. There is no password recovery.' },
  ]}>
    <Button onPress={() => router.push({ pathname: '/account', params: { mode: 'delete' } })}>Open your account</Button>
    <SupportLink subject="Habit Cash account deletion" />
  </LegalDocument>;
}
