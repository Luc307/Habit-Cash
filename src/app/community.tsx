import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Copy, Field, Heading, Screen, useTheme } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';

export default function CommunityForm() {
  const { styles } = useTheme();
  const { action } = useLocalSearchParams<{ action?: string }>();
  const { state, busy: saving } = useStore();
  const account = useCompetitive();
  const [name, setName] = useState(''), [duration, setDuration] = useState('7'), [code, setCode] = useState('');
  const [preview, setPreview] = useState<{ name: string; duration: number; count: number; code: string } | null>(null);
  const disabled = !account.ready || !account.signedIn || account.busy || saving;
  const submit = async (path: string, body: Record<string, unknown>) => {
    await account.perform(path, body);
  };
  if (state?.competitive?.snapshot?.community || (action !== 'create' && action !== 'join')) return <Redirect href="/communities" />;
  return <Screen back title={action === 'create' ? 'Create a community' : 'Join community'}>
    {action === 'create' ? <>
      <Field label="Name" maxLength={40} value={name} onChangeText={setName} />
      <Field label="Duration (days)" value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={2} />
      <Button disabled={disabled || !name.trim() || !Number.isInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 30} onPress={() => { void submit('/create', { name, duration: Number(duration) }); }}>Create community</Button>
    </> : <>
      <Field label="Community code" value={code} autoCapitalize="characters" autoCorrect={false} onChangeText={value => { setCode(value); setPreview(null); }} maxLength={30} />
      <Button disabled={disabled || !code.trim()} onPress={async () => { setPreview(await account.preview(code)); }}>Preview community</Button>
      {preview && <View style={styles.tile}><Heading>{preview.name}</Heading><Copy>{preview.duration} days · {preview.count} {preview.count === 1 ? 'player' : 'players'}</Copy><Button disabled={disabled} onPress={() => { void submit('/join', { code: preview.code }); }}>Join community</Button></View>}
    </>}
    {account.error ? <View accessibilityRole="alert"><Copy>{account.error}</Copy></View> : null}
  </Screen>;
}
