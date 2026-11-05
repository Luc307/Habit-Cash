import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Copy, Divider, Screen, useTheme } from '../../components/ui';
import { CommunityPanel } from '../../components/community-panel';
import { CommunityEntry } from '../../components/community-entry';
import { CompetitiveDevTools } from '../../components/competitive-dev-tools';
import { useCompetitive } from '../../data/competitive';
import { useStore } from '../../data/store';

export default function Communities() {
  const { colors, styles } = useTheme();
  const account = useCompetitive();
  const { state, update } = useStore();
  const local = state?.competitive, snapshot = local?.snapshot;
  const current = account.signedIn ? snapshot?.community : null;
  const community = current?.status === 'lobby' || current?.status === 'active' ? current : null;
  const open = (action: 'create' | 'join') => {
    if (!account.signedIn) { router.push('/account'); return; }
    router.push({ pathname: '/community', params: { action } });
  };
  if (!account.signedIn) return <Screen title="Community" fill><Divider />
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 32 }}>
      <Text style={[styles.text, { textAlign: 'center', maxWidth: 320 }]}>Log into your account or create one to join a community.</Text>
      <Button style={{ backgroundColor: colors.highlight, borderColor: colors.highlight }} textColor={colors.background} onPress={() => router.push('/account')}>Sign in to join</Button>
    </View>
    <CompetitiveDevTools />
  </Screen>;
  return <Screen title="Community" fill={!community}>
    {community ? <><Divider /><CommunityPanel key={community.id} community={community} /><CompetitiveDevTools /></> : <CommunityEntry disabled={!account.ready || account.busy} onCreate={() => open('create')} onJoin={() => open('join')} />}
    {account.error ? <View accessibilityRole="alert"><Copy>{account.error}</Copy></View> : null}
    {account.offline && community && <Copy small>Offline. Showing saved community.</Copy>}
    {!!local?.rejected.length && <View style={styles.tile}><Copy>{local.rejected.at(-1)!.message}</Copy><Button quiet onPress={() => { void update(s => { if (s.competitive) s.competitive.rejected = []; }); }}>Dismiss</Button></View>}
  </Screen>;
}
