import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { Button, Copy, Screen, useTheme } from './ui';
import { CompetitionDialog, CompetitionEmblem, CompetitionTab, useDeveloperShortcut } from './competition-tab';
import { CommunityPanel } from './community-panel';
import { CompetitiveDevTools } from './competitive-dev-tools';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { liveCompetitionResult, pendingCompetitionResult } from '../domain/competition-result';

export function Communities({ switcher, back }: { switcher: ReactNode; back?: boolean }) {
  const { styles } = useTheme();
  const account = useCompetitive();
  const { state, update } = useStore();
  const [dialog, setDialog] = useState<'notice' | 'tools' | null>(null);
  const openTools = useCallback(() => setDialog('tools'), []);
  useDeveloperShortcut(openTools, !dialog);
  const local = account.signedIn ? state?.competitive : undefined;
  const focused = useIsFocused();
  const watchingRound = useRef<string | null>(null);
  const pendingResult = pendingCompetitionResult(local);
  const current = local?.snapshot?.community;
  const community = current?.status === 'lobby' || current?.status === 'active' ? current : null;
  const rejected = local?.rejected.at(-1);
  const open = (action: 'create' | 'join') => router.push({ pathname: '/community', params: { action } });
  useEffect(() => {
    const visible = focused && account.ready && account.signedIn;
    const result = liveCompetitionResult(local, watchingRound.current, visible);
    watchingRound.current = visible && community?.status === 'active' ? community.id : null;
    if (result) {
      setDialog(null);
      router.push({ pathname: '/competition-finished', params: { id: result } });
    }
  }, [focused, account.ready, account.signedIn, local, community]);

  const results = pendingResult && <Button quiet onPress={() => router.push({ pathname: '/competition-finished', params: { id: pendingResult } })}>View round results</Button>;
  const syncNotice = rejected && <View style={{ gap: 8 }}>
    <Copy>{rejected.message}</Copy>
    <Button quiet onPress={() => {
      void update(s => { if (s.competitive) s.competitive.rejected = []; });
      setDialog(null);
    }}>Dismiss notice</Button>
  </View>;

  return <>
    {community ? <Screen title="Compete" back={back} workspaceSpacing={38}>
      {switcher}
      {results}
      {account.offline && <Copy small>Offline. Showing saved community.</Copy>}
      {account.error ? <Copy small>{account.error}</Copy> : null}
      <CommunityPanel key={community.id} community={community} />
      {syncNotice}
    </Screen> : <CompetitionTab title="Compete" switcher={switcher} back={back} emblem={<View style={{ alignItems: 'center', gap: 10 }}>
      <CompetitionEmblem name="Community" onShortcut={openTools} />
      <Text accessibilityRole="header" style={[styles.title, { fontSize: 44, letterSpacing: -1.2, textAlign: 'center' }]}>Community</Text>
    </View>}
      summary="1–30 day rounds · 2–20 players">
      {account.error ? <Text accessibilityRole="alert" numberOfLines={2} style={styles.small}>{account.error}</Text> : null}
      {results}
      {rejected && <Button quiet style={{ alignItems: 'center' }} onPress={() => setDialog('notice')}>Review sync notice</Button>}
      {!account.signedIn ? <Button primary style={{ alignSelf: 'center' }} onPress={() => router.push('/account')}>Sign in to join</Button> : <>
        <Button disabled={!account.ready || account.busy} primary style={{ alignSelf: 'center' }} onPress={() => open('create')}>Create community</Button>
        <Button disabled={!account.ready || account.busy} style={{ alignSelf: 'center' }} onPress={() => open('join')}>Join with code</Button>
      </>}
    </CompetitionTab>}
    {dialog === 'tools' && <CompetitionDialog title="Community test tools" onClose={() => setDialog(null)}><CompetitiveDevTools onSignIn={() => { setDialog(null); router.push('/account'); }} /></CompetitionDialog>}
    {dialog === 'notice' && <CompetitionDialog title="Sync notice" onClose={() => setDialog(null)}>{syncNotice}</CompetitionDialog>}
  </>;
}
