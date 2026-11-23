import { Link, router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { CONTENT_POLICY, contentRules } from '../domain/content-rules';
import { Button, Copy, FieldError, Screen, useTheme } from './ui';

export function CompetitionAccess({ back, children }: { back?: boolean; children: ReactNode }) {
  const account = useCompetitive();
  const { state } = useStore();
  const { colors } = useTheme();
  const local = account.signedIn ? state?.competitive : undefined;

  if (!account.ready) return <Screen title="Compete" back={back}>
    <ActivityIndicator accessibilityLabel="Checking competition access" color={colors.accent} />
  </Screen>;
  const rules = local?.snapshot?.contentRules;
  if (rules?.policy === CONTENT_POLICY && rules.accepted) return children;
  return <CompetitionRules key={local?.account ?? 'signed-out'} back={back} />;
}

function CompetitionRules({ back }: { back?: boolean }) {
  const account = useCompetitive();
  const { state } = useStore();
  const { styles } = useTheme();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const policy = account.signedIn ? state?.competitive?.snapshot?.contentRules?.policy : undefined;
  const needsUpdate = !!policy && policy !== CONTENT_POLICY;

  const agree = async () => {
    setSaving(true);
    setError('');
    try { await account.acceptContentRules(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save your agreement. Try again.'); }
    finally { setSaving(false); }
  };

  return <Screen title={back ? 'Content rules' : undefined} back={back} showAccount={false}>
    <View style={{ gap: 16 }}>
      {!back && <Text accessibilityRole="header" style={[styles.title, { fontSize: 38, letterSpacing: -1.2 }]}>Content rules</Text>}
      <Copy>Agree before joining Ranked or Community.</Copy>
      {contentRules.map(rule => <View key={rule.title} style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={styles.subheading}>{rule.title}</Text>
        <Text style={[styles.text, { fontSize: 15, lineHeight: 22 }]}>{rule.text}</Text>
      </View>)}
      <Link href="/content-rules" style={[styles.text, { minHeight: 44, paddingVertical: 10, textDecorationLine: 'underline' }]}>
        Full rules and reporting information
      </Link>
      <FieldError>{needsUpdate ? 'Reopen Habit Cash to load the latest content rules.' : error}</FieldError>
      {account.signedIn
        ? <Button disabled={saving || account.busy || needsUpdate} onPress={() => { void agree(); }}>{saving ? 'Saving…' : 'Agree'}</Button>
        : <Button onPress={() => router.push({ pathname: '/account', params: { mode: 'compete' } })}>Sign in to agree</Button>}
    </View>
  </Screen>;
}
