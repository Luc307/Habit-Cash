import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Button, Confirm, Copy, Field, Heading, Icon, Screen, colors, styles } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { exportBackup } from '../data/files';
import { accountData } from '../domain/account';
import { validUsername } from '../domain/username';
import { validProfilePicture } from '../domain/profile-picture';
import { useFeedback } from '../components/feedback';

type Step = 'welcome' | 'register' | 'login';
export default function Account() {
  const account = useCompetitive(), { state, busy: saving, act } = useStore();
  const feedback = useFeedback();
  const [step, setStep] = useState<Step>('welcome');
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false), [notice, setNotice] = useState('');
  const [photoOptions, setPhotoOptions] = useState(false), [processingPhoto, setProcessingPhoto] = useState(false);
  const [editingName, setEditingName] = useState(false), [nameDraft, setNameDraft] = useState(''), [nameError, setNameError] = useState('');
  const [confirmation, setConfirmation] = useState<'logout' | 'delete' | 'device' | 'account' | null>(null);
  const disabled = account.busy || saving || processingPhoto || !account.ready || !account.configured;
  const user = state?.competitive?.snapshot?.user;
  const changeStep = (next: Step) => { setStep(next); setPassword(''); setNotice(''); setVisible(false); };
  const submit = async () => {
    const result = await account.submit(step === 'register' ? '/register' : '/login', { username: username.trim(), password });
    if (result === 'signed-in') changeStep('welcome');
  };
  const canSubmit = validUsername(username) && password.length >= 10 && password.length <= 128;
  const backup = async () => { try { if (state) await exportBackup(JSON.stringify(accountData(state), null, 2)); } catch { setNotice('Could not export your backup. Please retry.'); } };
  const changePhoto = async () => {
    const owner = user?.id;
    setNotice('');
    try {
      // Open the picker in the tap handler so mobile browsers retain user activation.
      const selected = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, quality: 1 });
      if (selected.canceled) return;
      setProcessingPhoto(true);
      const asset = selected.assets[0], size = Math.min(asset.width, asset.height);
      if (!size) throw Error('This image could not be opened. Choose another photo.');
      const context = ImageManipulator.manipulate(asset.uri);
      try {
        const image = await context.crop({ originX: Math.floor((asset.width - size) / 2), originY: Math.floor((asset.height - size) / 2), width: size, height: size }).resize({ width: 256, height: 256 }).renderAsync();
        try {
          const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: .8, base64: true });
          const picture = `data:image/jpeg;base64,${result.base64 ?? ''}`;
          if (!validProfilePicture(picture)) throw Error('This image could not be prepared. Choose another photo.');
          if (await act(s => { if (s.competitive?.account !== owner) throw Error('Account changed. Please choose your photo again.'); s.profilePicture = picture; })) setPhotoOptions(false);
        } finally { image.release(); }
      } finally { context.release(); }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open this photo. Please try another image.'); }
    finally { setProcessingPhoto(false); }
  };
  const syncLabel = account.conflict ? 'Sync needs attention' : account.offline ? 'Offline' : state?.cloud?.syncedAt ? `Last synced\n${new Date(state.cloud.syncedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}` : 'Sync pending';
  return <Screen title="Account" back fill>
    {!account.ready && <ActivityIndicator color={colors.mint} />}
    {account.error ? <View accessibilityRole="alert" style={styles.tile}><Copy>{account.error}</Copy><Copy small>Synchronization retries automatically when connected.</Copy></View> : null}
    {notice ? <View accessibilityLiveRegion="polite"><Copy>{notice}</Copy></View> : null}
    {account.signedIn ? <>
      <View style={accountStyles.profileRow}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 }}>
          <Text accessibilityRole="header" style={[styles.heading, { flexShrink: 1, marginTop: 0 }]}>{user?.username ?? user?.name ?? 'Your account'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit account name" accessibilityState={{ expanded: editingName, disabled }} disabled={disabled} onPress={() => { feedback('tap'); setNameDraft(user?.username ?? user?.name ?? ''); setNameError(''); setEditingName(!editingName); setPhotoOptions(false); }} style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? .45 : pressed ? .65 : 1 })}><Icon name="Edit" /></Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={state?.profilePicture ? 'Change or remove profile picture' : 'Upload profile picture'} accessibilityState={{ expanded: photoOptions, disabled }} disabled={disabled} onPress={() => { feedback('tap'); setPhotoOptions(!photoOptions); }} style={({ pressed }) => [accountStyles.photo, { opacity: disabled ? .45 : pressed ? .65 : 1 }]}>
          {processingPhoto ? <ActivityIndicator color={colors.mint} /> : state?.profilePicture ? <Image accessibilityLabel="Your profile picture" source={{ uri: state.profilePicture }} style={accountStyles.photoImage} /> : <Icon name="Account" />}
        </Pressable>
      </View>
      {editingName && <View style={{ gap: 12 }}>
        <Field label="Account name" value={nameDraft} onChangeText={value => { setNameDraft(value); setNameError(''); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={24} editable={!disabled} />
        <Copy small>3–24 letters, numbers or underscores. The name must be unique. Use your new name the next time you sign in.</Copy>
        {nameError ? <Text accessibilityRole="alert" style={styles.small}>{nameError}</Text> : null}
        <View style={styles.row}><Button disabled={disabled || !validUsername(nameDraft)} onPress={async () => { const error = await account.rename(nameDraft); if (error) setNameError(error); else setEditingName(false); }}>Save name</Button><Button quiet disabled={disabled} onPress={() => { setEditingName(false); setNameError(''); }}>Cancel</Button></View>
      </View>}
      {photoOptions && <View style={[styles.row, { justifyContent: 'flex-end' }]}>
        <Button disabled={disabled} onPress={() => { void changePhoto(); }}>{state?.profilePicture ? 'Change photo' : 'Upload photo'}</Button>
        {state?.profilePicture && <Button disabled={disabled} onPress={async () => { if (await act(s => { delete s.profilePicture; })) setPhotoOptions(false); }}>Remove photo</Button>}
      </View>}
      <View style={accountStyles.summaryRow}>
        <Text style={[styles.small, { flex: 1 }]}>Habits, tasks and progress belong to this account.</Text>
        <Text accessibilityLabel={state?.cloud?.syncedAt && !account.offline && !account.conflict ? `Last synced ${new Date(state.cloud.syncedAt).toLocaleString('en-US')}` : syncLabel} style={[styles.small, accountStyles.sync]}>{syncLabel}</Text>
      </View>
      {account.conflict && <View style={{ gap: 12 }}>
        <Heading>Choose which version to keep.</Heading>
        <Copy>This device and your account both have changes. Export a backup first. Your selection replaces the other version; versions are not merged.</Copy>
        <Button disabled={account.busy} onPress={() => { void backup(); }}>Export this device’s backup</Button>
        <Button disabled={disabled} onPress={() => setConfirmation('account')}>Use account data</Button>
        <Button disabled={disabled} onPress={() => setConfirmation('device')}>Use this device’s data</Button>
      </View>}
      <View style={{ flexGrow: 1, minHeight: 48 }} />
      {confirmation && <Confirm title={confirmation === 'logout' ? 'Sign out?' : confirmation === 'delete' ? 'Delete your account?' : 'Replace this version?'} action={confirmation === 'logout' ? 'Sign out' : confirmation === 'delete' ? 'Delete account permanently' : 'Use selected version'} onCancel={() => setConfirmation(null)} onConfirm={async () => {
        const success = confirmation === 'device' || confirmation === 'account' ? await account.resolve(confirmation) : await account.logout(confirmation === 'delete');
        if (success) { setConfirmation(null); setUsername(''); }
      }}>{confirmation === 'logout' ? 'Your data must sync first. Signing out clears account data from this device. Sign in again to restore it.' : confirmation === 'delete' ? 'Permanently delete your account, synced habits and progress. This device is cleared; other devices lose access when they reconnect. Leaving an active competition applies its 10% penalty. Export a backup first.' : confirmation === 'device' ? 'Replace the account copy with this device’s habits and progress. Other devices will receive this version.' : 'Replace this device’s habits and progress with the latest account copy. Export a backup first to keep this device’s version.'}</Confirm>}
      <View style={accountStyles.actions}>
        <Button disabled={disabled} textColor="#FFD0D0" style={accountStyles.signOut} onPress={() => setConfirmation('logout')}>Sign out</Button>
        <Button disabled={disabled} textColor="#FFD0D0" style={accountStyles.deleteAccount} onPress={() => setConfirmation('delete')}>Delete account</Button>
      </View>
    </> : step === 'welcome' ? <>
      <Heading>Your progress. Everywhere.</Heading>
      <Copy>One account name. One password. Your habits and progress on all your devices.</Copy>
      <Button disabled={disabled} onPress={() => changeStep('register')}>Create account</Button>
      <Button quiet disabled={disabled} onPress={() => changeStep('login')}>Already have an account? Sign in</Button>
      <Copy small>You can keep tracking without an account.</Copy>
    </> : <>
      <Heading>{step === 'register' ? 'Create your account.' : 'Welcome back.'}</Heading>
      <Field label="Account name" value={username} onChangeText={setUsername} autoComplete="username" textContentType="username" autoCapitalize="none" autoCorrect={false} maxLength={24} editable={!account.busy} />
      {step === 'register' && <Copy small>3–24 letters, numbers or underscores. Your name is unique; uppercase and lowercase count as the same.</Copy>}
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry={!visible} autoComplete={step === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect={false} maxLength={128} editable={!account.busy} />
      <Button quiet label={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)}>{visible ? 'Hide password' : 'Show password'}</Button>
      {step === 'register' && <Copy small>10–128 characters. Keep your account name and password safe; there is no password recovery.</Copy>}
      <Button disabled={disabled || !canSubmit} onPress={() => { void submit(); }}>{account.busy ? 'Please wait…' : step === 'register' ? 'Create account' : 'Sign in'}</Button>
      <Button quiet disabled={account.busy} onPress={() => changeStep(step === 'login' ? 'register' : 'login')}>{step === 'login' ? 'Create an account instead' : 'Already have an account? Sign in'}</Button>
    </>}
    {!account.configured && <Copy small>Account connection is unavailable in this build. Local tracking remains available.</Copy>}
  </Screen>;
}

const accountStyles = StyleSheet.create({
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  photo: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImage: { width: 64, height: 64 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  sync: { width: 106, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  signOut: { flex: 1, alignItems: 'center', backgroundColor: '#2D2C47', borderColor: '#965D70' },
  deleteAccount: { flex: 1, alignItems: 'center', backgroundColor: '#582E43', borderColor: '#C76A7D' },
});
