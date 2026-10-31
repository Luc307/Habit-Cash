import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { setStringAsync } from 'expo-clipboard';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import type { Community } from '../domain/competitive';
import { activeRun, money } from '../domain/model';
import { competitionPlacement } from '../domain/competition-result';
import { timeLeft } from '../domain/time-left';
import { CompetitiveChart } from './competitive-chart';
import { communityPlayerColor } from '../domain/community-chart';
import { LeagueBadge } from './league-badge';
import { Button, Confirm, Copy, Icon, useTheme } from './ui';

export function CommunityPanel({ community }: { community: Community }) {
  const { colors, styles, isDark } = useTheme();
  const panelStyles = createPanelStyles(colors);
  const account = useCompetitive(), { state, now, busy: saving, update } = useStore();
  const [confirm, setConfirm] = useState<'attach' | 'leave' | null>(null), [copied, setCopied] = useState(false), [copyError, setCopyError] = useState('');
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);
  const copyCode = async () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
    setCopied(false); setCopyError('');
    try {
      if (!await setStringAsync(community.code)) throw Error('Copy failed');
      setCopied(true);
      copyTimer.current = setTimeout(() => setCopied(false), 2500);
    } catch { setCopyError('Could not copy. Select the code and copy it manually.'); }
  };
  const snapshot = state?.competitive?.snapshot, run = state && activeRun(state), binding = state?.competitive?.binding;
  const current = snapshot?.community?.id === community.id;
  const lobby = community.status === 'lobby', active = community.status === 'active';
  const creator = snapshot?.user.id === community.creator;
  const players = community.players.filter(player => !player.left);
  const disabled = account.busy || saving || account.offline;
  const perform = async (path: string) => { if (await account.perform(path, { community: community.id })) setConfirm(null); };
  return <>
    <Text accessibilityRole="header" style={panelStyles.name}>{`"${community.name}"`}</Text>
    {community.testing && <Copy small>Private test round · Saved stock unchanged.</Copy>}
    <Text style={[styles.small, { fontSize: 14.3, lineHeight: 22 }]}>{lobby ? `${community.duration}-day round · Lobby phase` : active ? `${timeLeft(community.endsAt! - (snapshot?.serverTime ?? now))} · Ends ${new Intl.DateTimeFormat('en-US', { timeZone: state?.zone || 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(community.endsAt!)}` : community.status === 'finished' ? 'Final results' : 'Lobby closed'}</Text>
    <View style={{ height: 1, backgroundColor: colors.divider }} />
    {(active || community.status === 'finished') && <CompetitiveChart localUserId={snapshot?.user.id} community={community} zone={state?.zone || 'UTC'} />}
    <Text accessibilityRole="header" style={panelStyles.playersTitle}>{lobby || community.status === 'cancelled' ? 'Players' : 'Leaderboard'}</Text>
    <View>{community.players.map(player => {
      const isYou = player.id === snapshot?.user.id;
      const photo = player.profilePicture;
      return <View key={player.id} style={panelStyles.player}>
        <View style={{ flex: 1, gap: 10 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 10 }}><Text style={styles.buttonText}>{!lobby && competitionPlacement(community, player) ? `${competitionPlacement(community, player)}. ` : ''}<Text style={{ fontSize: 18 }}>{player.name}</Text>{player.left ? ' · Left' : ''}</Text><LeagueBadge rating={player.rating} />{player.title && <View style={{ borderWidth: 1, borderColor: colors.mint, borderRadius: 16, paddingHorizontal: 9, paddingVertical: 3, maxWidth: '100%' }}><Text style={[styles.small, { color: colors.mint, fontWeight: '700' }]}>{player.title}</Text></View>}{player.id === community.creator && <Text style={[styles.small, { fontWeight: '400' }]}>[creator]</Text>}</View>{!lobby && community.status !== 'cancelled' && <Text style={[styles.small, { color: communityPlayerColor(community, player, snapshot?.user.id, colors.accent, isDark) }]}>{player.progress >= 0 ? '+' : ''}{player.progress.toFixed(2)}%</Text>}</View>
        <View style={{ alignItems: 'flex-end' }}>{isYou ? <Text style={styles.buttonText}>(you)</Text> : photo ? <Image accessibilityLabel={`${player.name}'s profile picture`} source={{ uri: photo }} style={panelStyles.photo} /> : <View accessibilityLabel={`${player.name}'s default profile picture`} style={[panelStyles.photo, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }]}><Icon name="Account" /></View>}</View>
      </View>;
    })}</View>
    {lobby && !community.testing && <><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text selectable style={[styles.text, { flex: 1, fontSize: 15 }]}>Code: {community.code}</Text><Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.mint, width: 48 }]}>{copied ? 'Copied' : ''}</Text><Button onPress={() => { void copyCode(); }}>Copy code</Button></View>{copyError ? <Copy small>{copyError}</Copy> : null}</>}
    {community.status === 'finished' && community.players.find(player => player.id === snapshot?.user.id)?.rank === 1 && <Copy>{community.testing ? 'Test win. +30% stock bonus simulated. Your saved stock is unchanged.' : snapshot?.effects.some(effect => effect.id === `${community.id}:${snapshot.user.id}:win` && effect.amount > 0) ? 'You won. +30% stock bonus applied.' : 'You won. Your run ended before the bonus.'}</Copy>}
    {current && (lobby || active) && <View style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch', marginTop: 64 }}>
      {lobby && creator && <Button label="Start round" disabled={disabled || players.length < 2} style={panelStyles.action} onPress={() => { void perform('/start'); }}>Start round{players.length < 2 && <Text style={{ fontSize: 12, fontWeight: '400' }}>{'\n'}{community.testing ? 'Add a test opponent below to start.' : 'Invite at least one more player to start.'}</Text>}</Button>}
      <View style={{ flex: 1, gap: 8 }}>
        {confirm === 'leave' ? <>
          <Text accessibilityLiveRegion="polite" style={styles.small}>{community.testing ? 'Leave this test community? Your saved stock stays unchanged.' : active ? 'Leave? Your stock loses 10%.' : creator ? 'Leave and close this lobby?' : 'Leave this community?'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
            <Button quiet disabled={account.busy || saving} style={{ flex: 1, alignItems: 'center' }} onPress={() => setConfirm(null)}>Cancel</Button>
            <Button disabled={disabled} textColor={colors.danger} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider }} onPress={() => { void perform('/leave'); }}>Leave</Button>
          </View>
        </> : <Button disabled={disabled} textColor={colors.danger} style={{ ...panelStyles.action, backgroundColor: colors.dangerSurface, borderColor: colors.divider }} onPress={() => setConfirm('leave')}>Leave community</Button>}
      </View>
    </View>}
    {current && snapshot?.linkedRun && run && run.id !== snapshot.linkedRun && !(binding?.localRun === run.id && binding.serverRun === snapshot.linkedRun) && <Button quiet disabled={disabled} onPress={() => setConfirm('attach')}>Use account progress on this device</Button>}
    {confirm === 'attach' && <Confirm title="Use account progress?" action="Connect this device" onCancel={() => setConfirm(null)} onConfirm={async () => { if (await update(s => { if (s.competitive?.snapshot?.linkedRun && run) s.competitive.binding = { localRun: run.id, serverRun: s.competitive.snapshot.linkedRun, from: s.competitive.snapshot.serverTime }; })) setConfirm(null); }}>Only future completions will count toward the account’s existing run. Confirmed stock: {money(snapshot?.personalValue ?? 0)}.</Confirm>}
  </>;
}

const createPanelStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  name: { color: colors.text, fontSize: 37.4, fontWeight: '800', textAlign: 'center', letterSpacing: -1, marginTop: 6 },
  playersTitle: { color: colors.text, fontSize: 30.6, fontWeight: '800', letterSpacing: -.8 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 84, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.divider },
  photo: { width: 44, height: 44, borderRadius: 22 },
  action: { flex: 1, alignItems: 'center', minHeight: 76, paddingHorizontal: 12 },
});
