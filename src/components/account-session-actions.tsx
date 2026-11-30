import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { Button, FieldError } from './ui';

const signOut = { background: '#FFDFC4', text: '#652C10' };
const deleteAccount = { background: '#B42336', text: '#FFFFFF' };

export function AccountSessionActions() {
  const account = useCompetitive();
  const { busy } = useStore();
  const [action, setAction] = useState<'signOut' | 'delete'>();
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const disabled = busy || account.busy;
  useFocusEffect(useCallback(() => () => setAction(undefined), []));

  if (!account.ready) return null;
  if (!account.signedIn) return <Button solid={deleteAccount} style={{ alignSelf: 'center' }} onPress={() => {
    router.push('/delete-account');
  }}>Delete account</Button>;

  const press = async (next: 'signOut' | 'delete') => {
    if (disabled || pending.current) return;
    setFailed(false);
    if (action !== next) {
      setAction(next);
      return;
    }
    pending.current = true;
    try {
      setFailed(!await account.logout(next === 'delete'));
    } finally {
      pending.current = false;
      setAction(undefined);
    }
  };

  return <>
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Button solid={signOut} style={{ flex: 1, alignSelf: 'stretch' }} disabled={disabled}
        label={action === 'signOut' ? 'Sure? Confirm sign out' : undefined}
        onPress={() => { void press('signOut'); }}>{action === 'signOut' ? 'Sure?' : 'Sign out'}</Button>
      <Button solid={deleteAccount} style={{ flex: 1, alignSelf: 'stretch' }} disabled={disabled}
        label={action === 'delete' ? 'Sure? Confirm permanent account deletion' : undefined}
        onPress={() => { void press('delete'); }}>{action === 'delete' ? 'Sure?' : 'Delete account'}</Button>
    </View>
    {failed && <FieldError>{account.error || (account.offline ? 'Connect to the internet and try again.' : 'Could not finish. Try again.')}</FieldError>}
  </>;
}
