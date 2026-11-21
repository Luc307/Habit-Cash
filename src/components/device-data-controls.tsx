import { useState } from 'react';
import { router } from 'expo-router';
import { Button, Confirm, Copy } from './ui';
import { useStore } from '../data/store';
import { exportBackup, pickBackup } from '../data/files';
import { parseBackup } from '../data/validate';
import { accountData, preserveDeviceState } from '../domain/account';
import { emptyState, touch, type State } from '../domain/model';

export function DeviceDataControls() {
  const { state, busy, act } = useStore();
  const [incoming, setIncoming] = useState<State | null>(null), [confirmDelete, setConfirmDelete] = useState(false), [message, setMessage] = useState('');
  const backup = async () => {
    if (!state) return;
    try { await exportBackup(JSON.stringify(accountData(state), null, 2)); setMessage('Backup prepared. Keep it somewhere safe.'); }
    catch (error) { setMessage(String(error)); }
  };
  return <>
    <Button quiet disabled={busy || !state} onPress={() => { void backup(); }}>Export backup</Button>
    <Button quiet disabled={busy} onPress={async () => { try { const text = await pickBackup(); if (text !== null) { setIncoming(parseBackup(text)); setMessage(''); } } catch (error) { setMessage(String(error)); } }}>Import backup</Button>
    {incoming && <Confirm title="Replace local data?" action="Replace with this backup" onCancel={() => setIncoming(null)} onConfirm={async () => { if (await act(s => preserveDeviceState(incoming, s))) { setIncoming(null); setMessage('Backup imported.'); } }}>{incoming.items.length} actions, {incoming.runs.length} runs, {incoming.completions.length} completion records. Existing data will be replaced atomically. Export your current backup first. Purchases and consent are never imported.</Confirm>}
    {message ? <Copy>{message}</Copy> : null}
    <Button quiet disabled={busy || !!(state?.competitive || state?.cloud)} onPress={() => setConfirmDelete(true)}>Delete data on this device</Button>
    {(state?.competitive || state?.cloud) && <Copy small>Sign out or remove the previous account before clearing data on this device.</Copy>}
    {confirmDelete && <Confirm title="Delete all local data?" action="Delete data permanently" onCancel={() => setConfirmDelete(false)} onConfirm={async () => { if (await act((_, at) => { const next = emptyState(); touch(next, at); return next; })) router.replace('/'); }}>This permanently removes all habits, tasks, runs and history from this device. Export a backup first. This does not delete your exported backups or server account.</Confirm>}
  </>;
}
