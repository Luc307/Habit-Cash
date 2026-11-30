import { useState } from 'react';
import { View } from 'react-native';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { Button, Confirm, Copy, FieldError } from './ui';

export function RemovePreviousAccount({ onRemoved }: { onRemoved?: () => void }) {
  const account = useCompetitive();
  const { state, busy } = useStore();
  const [removeOwner, setRemoveOwner] = useState<string | null>(null);
  const owner = state?.cloud?.account ?? state?.competitive?.account;
  const disabled = busy || account.busy;

  if (!account.ready || account.signedIn || !owner) return null;
  return removeOwner === owner
    ? <Confirm title="Remove the previous account from this device?" action="Remove from this device" disabled={disabled}
        onCancel={() => setRemoveOwner(null)} onConfirm={async () => {
          if (await account.removeDeviceAccount(owner)) {
            setRemoveOwner(null);
            onRemoved?.();
          }
        }}>This clears the previous account’s data on this device, including unsynced changes. Export a backup in Safety and privacy to keep a copy. The server account stays intact.</Confirm>
    : <Button solid={{ background: '#FFDFC4', text: '#652C10' }}
        style={{ alignSelf: 'stretch', minHeight: 52 }}
        disabled={disabled} onPress={() => setRemoveOwner(owner)}>Remove previous account from this device</Button>;
}

export function AccountSyncControls() {
  const account = useCompetitive();
  const { state, busy } = useStore();
  const [retrying, setRetrying] = useState(false);
  const [choice, setChoice] = useState<'account' | 'device' | null>(null);
  const disabled = busy || account.busy || retrying;

  if (!account.ready || !account.signedIn) return null;
  const problem = account.error || (account.offline ? 'Could not sync while offline.' : '');
  return <View style={{ gap: 10 }}>
    {state?.cloud?.syncedAt && !problem && !account.conflict
      ? <Copy small>Last synced {new Date(state.cloud.syncedAt).toLocaleString()}</Copy> : null}
    {problem ? <>
      <FieldError>{problem}</FieldError>
      <Button quiet disabled={disabled} onPress={async () => {
        setRetrying(true);
        try { await account.refresh(); }
        finally { setRetrying(false); }
      }}>{retrying ? 'Syncing…' : 'Retry sync'}</Button>
    </> : null}
    {account.conflict && <>
      <Copy>This device and your account both have changes. Export a backup before replacing either copy.</Copy>
      <Button quiet disabled={disabled} onPress={() => setChoice('account')}>Use account data</Button>
      <Button quiet disabled={disabled} onPress={() => setChoice('device')}>Use this device’s data</Button>
    </>}
    {choice && <Confirm title="Replace this version?" action="Use selected version" onCancel={() => setChoice(null)} onConfirm={async () => {
      if (await account.resolve(choice)) setChoice(null);
    }}>{choice === 'device' ? 'Replace the synced account copy with this device’s data. Other devices will receive this version.' : 'Replace this device’s data with the latest account copy.'}</Confirm>}
  </View>;
}
