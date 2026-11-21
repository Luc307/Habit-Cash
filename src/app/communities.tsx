import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { Button, Copy, useTheme } from '../components/ui';
import { CompetitionDialog, CompetitionEmblem, CompetitionTab, useDeveloperShortcut } from '../components/competition-tab';
import { CommunityPanel } from '../components/community-panel';
import { CompetitiveDevTools } from '../components/competitive-dev-tools';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { liveCompetitionResult, pendingCompetitionResult } from '../domain/competition-result';

export default function Communities() {
  const { colors, styles } = useTheme();
  const account = useCompetitive();
  const { state, update } = useStore();
  const [dialog, setDialog] = useState<'round' | 'tools' | null>(null);
  const openTools = useCallback(() => setDialog('tools'), []);
  useDeveloperShortcut(openTools, !dialog);
  const local = state?.competitive;
  const focused = useIsFocused();
  const watchingRound = useRef<string | null>(null);
  const pendingResult = account.signedIn ? pendingCompetitionResult(local) : null;
  const current = account.signedIn ? local?.snapshot?.community : null;
  const community = current?.status === 'lobby' || current?.status === 'active' ? current : null;
  const rejected = local?.rejected.at(-1);
  const open = (action: 'create' | 'join') => router.push({ pathname: '/community', params: { action } });
  const primary = { backgroundColor: colors.highlight, borderColor: colors.highlight, alignItems: 'center' } as const;
  useEffect(() => {
    const visible = focused && account.ready && account.signedIn;
    const result = liveCompetitionResult(local, watchingRound.current, visible);
    watchingRound.current = visible && community?.status === 'active' ? community.id : null;
    if (result) {
      setDialog(null);
      router.push({ pathname: '/competition-finished', params: { id: result } });
    }
  }, [focused, account.ready, account.signedIn, local, community]);
  return <>
    <CompetitionTab title="Community" emblem={<CompetitionEmblem name="Community" onShortcut={openTools} />}
      summary={community ? `${community.name} · ${community.status === 'lobby' ? 'Lobby' : 'Round in progress'}` : '1–30 day rounds · 2–20 players'}>
      {account.error ? <Text accessibilityRole="alert" numberOfLines={2} style={styles.small}>{account.error}</Text> : null}
      {pendingResult && <Button quiet onPress={() => router.push({ pathname: '/competition-finished', params: { id: pendingResult } })}>View round results</Button>}
      {rejected && !community && <Button quiet style={{ alignItems: 'center' }} onPress={() => setDialog('round')}>Review sync notice</Button>}
      {!account.signedIn ? <Button style={primary} textColor={colors.background} onPress={() => router.push('/account')}>Sign in to join</Button> : community ?
        <Button style={primary} textColor={colors.background} onPress={() => setDialog('round')}>View community</Button> : <>
          <Button disabled={!account.ready || account.busy} style={primary} textColor={colors.background} onPress={() => open('create')}>Create community</Button>
          <Button disabled={!account.ready || account.busy} style={{ alignItems: 'center' }} onPress={() => open('join')}>Join with code</Button>
        </>}
    </CompetitionTab>
    {dialog === 'tools' && <CompetitionDialog title="Community test tools" onClose={() => setDialog(null)}><CompetitiveDevTools onSignIn={() => { setDialog(null); router.push('/account'); }} /></CompetitionDialog>}
    {dialog === 'round' && <CompetitionDialog title={community ? 'Community round' : 'Sync notice'} onClose={() => setDialog(null)}>
      {community && <CommunityPanel key={community.id} community={community} />}
      {account.error ? <Copy small>{account.error}</Copy> : null}
      {account.offline && community && <Copy small>Offline. Showing saved community.</Copy>}
      {rejected && <>
        <Copy>{rejected.message}</Copy>
        <Button quiet onPress={() => { void update(s => { if (s.competitive) s.competitive.rejected = []; }); if (!community) setDialog(null); }}>Dismiss notice</Button>
      </>}
    </CompetitionDialog>}
  </>;
}
