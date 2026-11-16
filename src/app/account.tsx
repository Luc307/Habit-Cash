import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Divider, Button, Confirm, Copy, Field, FieldError, Heading, Icon, Screen, useTheme } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { exportBackup } from '../data/files';
import { accountData } from '../domain/account';
import { validUsername } from '../domain/username';
import { validProfilePicture } from '../domain/profile-picture';
import { useFeedback } from '../components/feedback';
import { LeagueBadge } from '../components/league-badge';
import { earnedGoals, GOALS } from '../domain/goals';

export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const deletionMode = mode === 'delete';
  const { colors, styles } = useTheme();
  const accountStyles = createAccountStyles(colors);
  const account = useCompetitive(), { state, busy: saving, act } = useStore();
  const feedback = useFeedback();
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [attempted, setAttempted] = useState(false), [signInError, setSignInError] = useState('');
  const [retryingSync, setRetryingSync] = useState(false);
  const [visible, setVisible] = useState(false), [notice, setNotice] = useState('');
  const [photoOptions, setPhotoOptions] = useState(false), [processingPhoto, setProcessingPhoto] = useState(false);
  const [editingName, setEditingName] = useState(false), [nameDraft, setNameDraft] = useState(''), [nameError, setNameError] = useState('');
  const [confirmation, setConfirmation] = useState<'logout' | 'delete' | 'device' | 'account' | null>(null);
  const [removeDeviceOwner, setRemoveDeviceOwner] = useState<string | null>(null);
  const linkedOwner = state?.cloud?.account ?? state?.competitive?.account;
  const disabled = account.busy || saving || processingPhoto || !account.ready || !account.configured;
  const user = state?.competitive?.snapshot?.user;
  const earnedTitles = state ? earnedGoals(state, state.lastSeen).map(goal => goal.title) : [];
  const usernameError = !validUsername(username) ? 'Use 3–24 letters, numbers or underscores.' : '';
  const passwordError = password.length < 5 || password.length > 50 ? 'Enter your password (5–50 characters).' : '';
  const submit = async () => {
    if (disabled) return;
    setAttempted(true);
    setSignInError('');
    if (usernameError || passwordError) return;
    const result = await account.submit(deletionMode ? '/login' : '/authenticate', { username: username.trim(), password }, setSignInError);
    if (result === 'signed-in') { setPassword(''); setNotice(''); setVisible(false); setAttempted(false); }
  };
  const accessError = signInError || account.error || (!account.configured ? 'Account connection is unavailable in this build. Local tracking remains available.' : '');
  const syncError = account.error || (account.offline ? 'Could not connect to sync your data.' : '');
  const retrySync = async () => {
    setRetryingSync(true);
    try { await account.refresh(); }
    finally { setRetryingSync(false); }
  };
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
  const syncLabel = account.conflict ? 'Sync needs attention' : account.offline ? 'Offline' : state?.cloud?.syncedAt ? `Last synced\n${new Date(state.cloud.syncedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}` : 'Sync pending';
  return <Screen title="Account" back fill showAccount={false}>
    {!account.ready && <ActivityIndicator color={colors.mint} />}
    {notice ? <View accessibilityLiveRegion="polite"><Copy>{notice}</Copy></View> : null}
    {account.signedIn ? <>
      <View style={accountStyles.profileRow}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0, gap: 6 }}>
          <Text accessibilityRole="header" style={[styles.heading, { flexShrink: 1, marginTop: 0, lineHeight: 36 }]}>{user?.username ?? user?.name ?? 'Your account'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit account name" accessibilityState={{ expanded: editingName, disabled }} disabled={disabled} onPress={() => { feedback('tap'); setNameDraft(user?.username ?? user?.name ?? ''); setNameError(''); setEditingName(!editingName); setPhotoOptions(false); }} style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'flex-start', justifyContent: 'center', paddingBottom: 4, opacity: disabled ? .45 : pressed ? .65 : 1 })}><Icon name="Edit" color={colors.secondary} size={17} /></Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={state?.profilePicture ? 'Change or remove profile picture' : 'Upload profile picture'} accessibilityState={{ expanded: photoOptions, disabled }} disabled={disabled} onPress={() => { feedback('tap'); setPhotoOptions(!photoOptions); }} style={({ pressed }) => [styles.control, accountStyles.photo, { opacity: disabled ? .45 : pressed ? .65 : 1 }]}>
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
        <Text accessibilityLabel={state?.cloud?.syncedAt && !account.offline && !account.conflict ? `Last synced ${new Date(state.cloud.syncedAt).toLocaleString(undefined)}` : syncLabel} style={[styles.small, accountStyles.sync]}>{syncLabel}</Text>
      </View>
      {syncError ? <View style={styles.tile}>
        <FieldError>{syncError}</FieldError>
        <Button disabled={disabled || retryingSync} onPress={retrySync}>{retryingSync ? 'Syncing…' : 'Retry'}</Button>
      </View> : null}
      <Divider tight /><LeagueBadge rating={user?.rating} large /><Divider tight />
      <View style={{ gap: 8 }}><Heading>Titles</Heading><Copy small>Choose an earned title to show beside your name.</Copy>
        {GOALS.map(goal => { const earned = earnedTitles.includes(goal.title); return <Button key={goal.title} disabled={!earned || disabled} selected={state?.title === goal.title} onPress={() => { void act(s => { s.title = s.title === goal.title ? undefined : goal.title; }); }}>{earned ? goal.title : `🔒 ${goal.title} · $${goal.value}`}</Button>; })}
      </View>
      {account.conflict && <View style={{ gap: 12 }}>
        <Heading>Choose which version to keep.</Heading>
        <Copy>This device and your account both have changes. Export a backup first. Your selection replaces the other version; versions are not merged.</Copy>
        <Button disabled={account.busy} onPress={() => { void backup(); }}>Export this device’s backup</Button>
        <Button disabled={disabled} onPress={() => setConfirmation('account')}>Use account data</Button>
        <Button disabled={disabled} onPress={() => setConfirmation('device')}>Use this device’s data</Button>
      </View>}
      <View style={{ flexGrow: 1, minHeight: 48 }} />
      {(confirmation === 'device' || confirmation === 'account') && <Confirm title="Replace this version?" action="Use selected version" onCancel={() => setConfirmation(null)} onConfirm={async () => {
        if (await account.resolve(confirmation)) setConfirmation(null);
      }}>{confirmation === 'device' ? 'Replace the account copy with this device’s habits and progress. Other devices will receive this version.' : 'Replace this device’s habits and progress with the latest account copy. Export a backup first to keep this device’s version.'}</Confirm>}
      {!account.configured && <Copy small>Account connection is unavailable in this build. Local tracking remains available.</Copy>}
      <Button quiet onPress={() => router.push('/safety-privacy')}>Safety and privacy</Button>
      {confirmation === 'logout' || confirmation === 'delete' ? <View style={{ gap: 8 }}>
        <Text accessibilityLiveRegion="polite" style={styles.small}>{confirmation === 'logout' ? 'Sign out? Your data must sync first. Signing out clears account data from this device. Sign in again to restore it.' : 'Delete your account permanently? This deletes your account and synced data. Server backups may retain a copy for up to 30 days. Other devices lose access when they reconnect, but keep offline data until it is deleted there. Leaving an active Community round applies its 10% penalty. Deleting your account cancels an active ranked match. Export a backup first.'}</Text>
        <View style={accountStyles.actions}>
          <Button quiet disabled={disabled} style={{ flex: 1, alignItems: 'center' }} onPress={() => setConfirmation(null)}>Cancel</Button>
          <Button disabled={disabled} textColor={colors.danger} style={accountStyles.deleteAccount} onPress={async () => {
            if (await account.logout(confirmation === 'delete')) { setConfirmation(null); setUsername(''); }
          }}>{confirmation === 'logout' ? 'Sign out' : 'Delete account permanently'}</Button>
        </View>
      </View> : <View style={accountStyles.actions}>
        <Button disabled={disabled} textColor={colors.danger} style={accountStyles.deleteAccount} onPress={() => setConfirmation('delete')}>Delete account</Button>
        <Button disabled={disabled} textColor={colors.danger} style={accountStyles.signOut} onPress={() => setConfirmation('logout')}>Sign out</Button>
      </View>}
    </> : <>
      <Field label="Account name" value={username} onChangeText={value => { setUsername(value); setSignInError(''); }} autoComplete="username" textContentType="username" autoCapitalize="none" autoCorrect={false} maxLength={24} editable={!account.busy} error={attempted ? usernameError : ''} />
      <View style={{ gap: 8 }}>
        <Copy>Password</Copy>
        <View>
          <TextInput accessibilityLabel="Password" value={password} onChangeText={value => { setPassword(value); setSignInError(''); }} secureTextEntry={!visible} autoComplete="current-password" autoCapitalize="none" autoCorrect={false} maxLength={50} editable={!account.busy} returnKeyType="go" onSubmitEditing={() => { void submit(); }} selectionColor={colors.mint} style={[styles.input, accountStyles.passwordInput]} />
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'} accessibilityState={{ disabled: account.busy }} disabled={account.busy} onPress={() => { feedback('tap'); setVisible(value => !value); }} style={({ pressed }) => [styles.control, accountStyles.passwordToggle, { opacity: account.busy ? .45 : pressed ? .65 : 1 }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden={true}>
              <Path d="M2 12C6 4 18 4 22 12C18 20 6 20 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12" fill="none" stroke={colors.text} strokeWidth={1.7} strokeLinejoin="round" />
              {!visible && <Path d="M12 2V22" stroke={colors.text} strokeWidth={1.7} strokeLinecap="round" />}
            </Svg>
          </Pressable>
        </View>
        {attempted && <FieldError>{passwordError}</FieldError>}
      </View>
      <Button disabled={disabled} onPress={() => { void submit(); }}>{account.busy ? 'Please wait…' : deletionMode ? 'Sign in to delete account' : 'Continue'}</Button>
      <FieldError>{accessError}</FieldError>
      {account.ready && linkedOwner && <View style={{ gap: 8 }}>
        {removeDeviceOwner ? <Confirm title="Remove the previous account from this device?" action="Remove from this device" onCancel={() => setRemoveDeviceOwner(null)} onConfirm={async () => {
          if (await account.removeDeviceAccount(removeDeviceOwner)) setRemoveDeviceOwner(null);
        }}>This clears the previous account’s habits and progress from this device, including unsynced changes. Export a backup first if you want to keep them. The server account stays intact.</Confirm> : <>
          <Copy small>If you can’t sign in to the previous account, remove it from this device to continue.</Copy>
          <Button quiet disabled={saving || account.busy} onPress={() => { void backup(); }}>Export this device’s backup</Button>
          <Button quiet disabled={saving || account.busy} onPress={() => setRemoveDeviceOwner(linkedOwner)}>Remove previous account from this device</Button>
        </>}
      </View>}
      <View style={accountStyles.accessInfo}>
        <Text style={[styles.small, accountStyles.subtle]}>{deletionMode ? 'Use your existing account name and password. There is no password recovery.' : 'New account names create an account. Existing names sign in. Use 3–24 letters, numbers or underscores. New passwords need 12–50 characters; existing passwords still work. There is no password recovery.'}</Text>
        <Text style={[styles.small, accountStyles.subtle]}>Your account syncs habits, tasks, titles and progress to our server. Server backups may keep deleted account data for up to 30 days. Other devices keep offline data until it is removed there.</Text>
        <Text style={[styles.small, accountStyles.subtle]}>You can keep tracking without an account.</Text>
        <Button quiet onPress={() => router.push('/privacy')}>Privacy policy</Button>
        <Button quiet onPress={() => router.push('/terms')}>Terms of use</Button>
        <Button quiet onPress={() => router.push('/support')}>Support</Button>
        <Button quiet onPress={() => router.push('/safety-privacy')}>Safety and privacy</Button>
      </View>
    </>}
  </Screen>;
}

const createAccountStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  passwordInput: { paddingRight: 60 },
  passwordToggle: { position: 'absolute', top: 2, bottom: 2, right: 2, width: 48, alignItems: 'center', justifyContent: 'center' },
  accessInfo: { marginTop: 8, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.divider, gap: 10 },
  subtle: { color: colors.secondary },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  photo: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImage: { width: 64, height: 64 },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  sync: { width: 106, textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  signOut: { flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider },
  deleteAccount: { flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider },
});
