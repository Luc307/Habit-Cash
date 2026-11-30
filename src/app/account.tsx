import { useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Divider, Button, Copy, Field, FieldError, Heading, Icon, Input, Screen, useTheme } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { validUsername } from '../domain/username';
import { validProfilePicture } from '../domain/profile-picture';
import { useFeedback } from '../components/feedback';
import { LeagueBadge } from '../components/league-badge';
import { AnalyticsChoice } from '../components/analytics-choice';
import { BrowserNotificationSettings } from '../components/browser-notification-settings';
import { AccountSessionActions } from '../components/account-session-actions';
import { RemovePreviousAccount } from '../components/account-sync-controls';
import { SettingRow, SettingSwitch } from '../components/setting-row';

export default function Account() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const deletionMode = mode === 'delete';
  const { colors, styles } = useTheme();
  const accountStyles = createAccountStyles(colors);
  const account = useCompetitive(), { state, busy: saving, act } = useStore();
  const feedback = useFeedback();
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [attempted, setAttempted] = useState(false), [signInError, setSignInError] = useState('');
  const [visible, setVisible] = useState(false), [notice, setNotice] = useState('');
  const [photoOptions, setPhotoOptions] = useState(false), [processingPhoto, setProcessingPhoto] = useState(false);
  const [editingName, setEditingName] = useState(false), [nameDraft, setNameDraft] = useState(''), [nameError, setNameError] = useState('');
  const disabled = account.busy || saving || processingPhoto || !account.ready || !account.configured;
  const user = state?.competitive?.snapshot?.user;
  const usernameError = !validUsername(username) ? 'Use 3–24 letters, numbers or underscores.' : '';
  const passwordError = password.length < 5 || password.length > 50 ? 'Enter your password (5–50 characters).' : '';
  const submit = async () => {
    if (disabled) return;
    setAttempted(true);
    setSignInError('');
    if (usernameError || passwordError) return;
    const result = await account.submit(deletionMode ? '/login' : '/authenticate', { username: username.trim(), password }, setSignInError);
    if (result === 'signed-in') {
      setUsername(''); setPassword(''); setNotice(''); setVisible(false); setAttempted(false);
      if (mode === 'compete') {
        if (router.canGoBack()) router.back();
        else router.replace('/compete');
      }
    }
  };
  const accessError = signInError || account.error || (!account.configured ? 'Account connection is unavailable in this build. Local tracking remains available.' : '');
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
  if (deletionMode && account.signedIn) return <Redirect href="/delete-account" />;
  return <Screen title="Account" back fill>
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
        <View style={styles.row}><Button primary disabled={disabled || !validUsername(nameDraft)} onPress={async () => { const error = await account.rename(nameDraft); if (error) setNameError(error); else setEditingName(false); }}>Save name</Button><Button quiet disabled={disabled} onPress={() => { setEditingName(false); setNameError(''); }}>Cancel</Button></View>
      </View>}
      {photoOptions && <View style={[styles.row, { justifyContent: 'flex-end' }]}>
        <Button disabled={disabled} onPress={() => { void changePhoto(); }}>{state?.profilePicture ? 'Change photo' : 'Upload photo'}</Button>
        {state?.profilePicture && <Button disabled={disabled} onPress={async () => { if (await act(s => { delete s.profilePicture; })) setPhotoOptions(false); }}>Remove photo</Button>}
      </View>}
      <Divider tight /><LeagueBadge rating={user?.rating} large /><Divider tight />
      {state?.title && <View style={{ gap: 8 }}><Heading>Title</Heading><Copy>{state.title}</Copy></View>}
      {!account.configured && <Copy small>Account connection is unavailable in this build. Local tracking remains available.</Copy>}
    </> : <>
      <Field label="Account name" value={username} onChangeText={value => { setUsername(value); setSignInError(''); }} autoComplete="username" textContentType="username" autoCapitalize="none" autoCorrect={false} maxLength={24} editable={!account.busy} error={attempted ? usernameError : ''} />
      <View style={{ gap: 8 }}>
        <Copy>Password</Copy>
        {attempted && <FieldError>{passwordError}</FieldError>}
        <View>
          <Input accessibilityLabel="Password" aria-invalid={!!(attempted && passwordError) || undefined} value={password} onChangeText={value => { setPassword(value); setSignInError(''); }} secureTextEntry={!visible} autoComplete="current-password" autoCapitalize="none" autoCorrect={false} maxLength={50} editable={!account.busy} returnKeyType="go" onSubmitEditing={() => { void submit(); }} style={accountStyles.passwordInput} />
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'} accessibilityState={{ disabled: account.busy }} disabled={account.busy} onPress={() => { feedback('tap'); setVisible(value => !value); }} style={({ pressed }) => [styles.control, accountStyles.passwordToggle, { opacity: account.busy ? .45 : pressed ? .65 : 1 }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden={true}>
              <Path d="M2 12C6 4 18 4 22 12C18 20 6 20 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12" fill="none" stroke={colors.text} strokeWidth={1.7} strokeLinejoin="round" />
              {!visible && <Path d="M12 2V22" stroke={colors.text} strokeWidth={1.7} strokeLinecap="round" />}
            </Svg>
          </Pressable>
        </View>
      </View>
      <FieldError>{accessError}</FieldError>
      <Button primary disabled={disabled} onPress={() => { void submit(); }}>{account.busy ? 'Please wait…' : deletionMode ? 'Sign in to delete account' : 'Continue'}</Button>
      <RemovePreviousAccount onRemoved={() => setSignInError('')} />
      <View style={accountStyles.accessInfo}>
        <Text style={[styles.small, accountStyles.subtle]}>{deletionMode ? 'Use your existing account name and password. There is no password recovery.' : 'New account names create an account. Existing names sign in. Use 3–24 letters, numbers or underscores. New passwords need 12–50 characters; existing passwords still work. There is no password recovery.'}</Text>
        <Text style={[styles.small, accountStyles.subtle]}>You can keep tracking without an account.</Text>
      </View>
    </>}
    {!deletionMode && <View>
      <Text accessibilityRole="header" style={styles.subheading}>Settings</Text>
      <AnalyticsChoice />
      <SettingRow label="Sounds">
        <SettingSwitch accessibilityLabel="Sounds" disabled={saving} value={state?.preferences.sounds !== false}
          onValueChange={value => { void act(s => { s.preferences.sounds = value; }); }} />
      </SettingRow>
      <SettingRow label="Haptics">
        <SettingSwitch accessibilityLabel="Haptics" disabled={saving} value={state?.preferences.haptics !== false}
          onValueChange={value => { void act(s => { s.preferences.haptics = value; }); }} />
      </SettingRow>
      <BrowserNotificationSettings zone={state?.zone} />
    </View>}
    <View style={{ gap: 12 }}>
      {account.signedIn && (account.error || account.offline || account.conflict) && <Copy small>Sync needs attention.</Copy>}
      <Button quiet style={{ alignSelf: 'center' }} onPress={() => router.push('/safety-privacy')}>Safety and privacy</Button>
      <AccountSessionActions />
    </View>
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
});
