import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { Button, Confirm, FieldError } from './ui';

const signOut = { background: '#FFDFC4', text: '#652C10' };
const deleteAccount = { background: '#B42336', text: '#FFFFFF' };

export function AccountSessionActions() {
  const account = useCompetitive();
  const { busy } = useStore();
  const [action, setAction] = useState<'signOut' | 'delete'>();
  const pending = useRef(false);
  const disabled = busy || account.busy;

  if (!account.ready) return null;
  if (!account.signedIn) return <Button solid={deleteAccount} onPress={() => {
    router.push('/delete-account');
  }}>Delete account</Button>;

  if (action) {
    const deleting = action === 'delete';
    return <>
      <Confirm title={deleting ? 'Delete account permanently?' : 'Sign out?'}
        action={deleting ? 'Delete account' : 'Sign out'} disabled={disabled}
        solid={deleting ? deleteAccount : signOut} onCancel={() => setAction(undefined)}
        onConfirm={async () => {
          if (pending.current) return;
          pending.current = true;
          try {
            if (await account.logout(deleting)) setAction(undefined);
          } finally { pending.current = false; }
        }}>
        {deleting
          ? 'This permanently deletes your server account and synced data. Export a backup first if you want a copy.'
          : 'Your data syncs first. Signing out clears this device’s account copy. Sign in again to restore it.'}
      </Confirm>
      <FieldError>{account.error}</FieldError>
    </>;
  }

  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
    <Button solid={signOut} disabled={disabled} onPress={() => setAction('signOut')}>Sign out</Button>
    <Button solid={deleteAccount} disabled={disabled} onPress={() => setAction('delete')}>Delete account</Button>
  </View>;
}
