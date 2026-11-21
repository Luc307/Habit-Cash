import { router } from 'expo-router';
import { useState } from 'react';
import { LegalDocument, SupportLink } from '../components/legal-document';
import { Button, Confirm, FieldError } from '../components/ui';
import { DocumentTheme } from '../components/theme';
import { useCompetitive } from '../data/competitive';

export default function DeleteAccount() {
  const account = useCompetitive();
  const [confirm, setConfirm] = useState(false);
  return <DocumentTheme><LegalDocument title="Delete account" sections={[
    { title: 'Delete your server account', text: 'Sign in with your account name and password. You can then confirm deletion on this page.' },
    { title: 'What gets deleted', text: 'Deletion removes your account, synced plans and history, profile picture, session access, submitted photos, photo votes and notification tokens. Unfinished ranked matches are cancelled. Historical competition records may retain an internal participant identifier and results. Server backups may retain deleted data for up to 30 days. Other devices and your exported files keep offline copies until you remove them there.' },
    { title: 'Before deleting', text: 'Export a backup in Safety and privacy if you want a copy. Deletion is permanent. Leaving an active Community round applies its normal leave rules. Use Safety and privacy to clear only this device’s data.' },
    { title: 'Cannot sign in?', text: 'Email Luc Klein using the link below to request help with deletion. Include your account name, never your password. Ownership verification is required before account data can be removed. There is no password recovery.' },
  ]}>
    <Button quiet onPress={() => router.push('/safety-privacy')}>Safety and privacy</Button>
    {!account.ready ? null : account.signedIn ? confirm
      ? <Confirm title="Delete account permanently?" action="Delete account permanently" onCancel={() => setConfirm(false)} onConfirm={async () => {
        if (await account.logout(true)) router.replace('/account');
      }}>Your account and synced data will be deleted. Export a backup first if you want a copy.</Confirm>
      : <Button quiet disabled={account.busy} onPress={() => setConfirm(true)}>Delete account</Button>
      : <Button onPress={() => router.push({ pathname: '/account', params: { mode: 'delete' } })}>Sign in to delete account</Button>}
    {confirm && <FieldError>{account.error}</FieldError>}
    <SupportLink subject="Habit Cash account deletion" />
  </LegalDocument></DocumentTheme>;
}
