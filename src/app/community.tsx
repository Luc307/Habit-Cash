import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CompetitionAccess } from '../components/competition-access';
import { Button, Copy, Field, FieldError, Heading, Screen, useTheme } from '../components/ui';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';

export default function Community() {
  return <CompetitionAccess back><CommunityForm /></CompetitionAccess>;
}

function CommunityForm() {
  const { styles } = useTheme();
  const { action } = useLocalSearchParams<{ action?: string }>();
  const { state, busy: saving } = useStore();
  const account = useCompetitive();
  const [name, setName] = useState(''), [duration, setDuration] = useState('7'), [code, setCode] = useState('');
  const [preview, setPreview] = useState<{ name: string; duration: number; count: number; code: string } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [codeError, setCodeError] = useState(''), [submitError, setSubmitError] = useState('');
  const disabled = !account.ready || !account.signedIn || account.busy || saving || previewing;
  const submit = async (path: string, body: Record<string, unknown>) => {
    setSubmitError('');
    await account.perform(path, body, setSubmitError);
  };
  if (state?.competitive?.snapshot?.community || (action !== 'create' && action !== 'join')) return <Redirect href={{ pathname: '/compete', params: { mode: 'community' } }} />;
  return <Screen back title={action === 'create' ? 'Create a community' : 'Join community'}>
    {action === 'create' ? <>
      <Field label="Name" maxLength={40} value={name} onChangeText={setName} />
      <Field label="Duration (days)" value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={2} />
      <FieldError>{submitError}</FieldError>
      <Button disabled={disabled || !name.trim() || !Number.isInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 30} onPress={() => { void submit('/create', { name, duration: Number(duration) }); }}>Create community</Button>
    </> : <>
      <Field label="Community code" value={code} error={codeError} autoCapitalize="characters" autoCorrect={false} editable={!disabled} onChangeText={value => { setCode(value); setPreview(null); setCodeError(''); setSubmitError(''); }} maxLength={30} />
      <Button disabled={disabled} onPress={async () => {
        setCodeError('');
        setSubmitError('');
        setPreview(null);
        if (!code.trim()) { setCodeError('Enter a community code.'); return; }
        setPreviewing(true);
        try { setPreview(await account.preview(code.trim(), setCodeError)); }
        finally { setPreviewing(false); }
      }}>{previewing ? 'Checking code…' : 'Preview community'}</Button>
      {preview && <View style={styles.tile}><Heading>{preview.name}</Heading><Copy>{preview.duration} days · {preview.count} {preview.count === 1 ? 'player' : 'players'}</Copy><FieldError>{submitError}</FieldError><Button disabled={disabled} onPress={() => { void submit('/join', { code: preview.code }); }}>Join community</Button></View>}
    </>}
  </Screen>;
}
