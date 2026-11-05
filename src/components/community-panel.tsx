import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { setStringAsync } from 'expo-clipboard';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import type { Community } from '../domain/competitive';
import { activeRun, money } from '../domain/model';
import { competitionImpact, competitionPlacement } from '../domain/competition-result';
import { timeLeft } from '../domain/time-left';
import { CompetitiveChart } from './competitive-chart';
import { communityPlayerColor } from '../domain/community-chart';
import { LeagueBadge } from './league-badge';
import { readableColor } from './color';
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
  const accent = readableColor(colors.accent, colors.surface);
  const standings = lobby ? community.players : [...community.players].sort((a, b) => Number(a.left) - Number(b.left) || b.progress - a.progress);
  const disabled = account.busy || saving || account.offline;
  const perform = async (path: string) => { if (await account.perform(path, { community: community.id })) setConfirm(null); };
  return <View style={panelStyles.content}>
    <View style={panelStyles.roundHeader}>
      <Text accessibilityRole="header" style={panelStyles.name}>{community.name}</Text>
      <View style={panelStyles.statusRow}>
        <View style={panelStyles.status}><View style={[panelStyles.statusDot, { backgroundColor: accent }]} /><Text style={[styles.small, { color: accent, fontWeight: '700' }]}>{lobby ? 'Lobby' : active ? 'Round in progress' : community.status === 'finished' ? 'Final results' : 'Lobby closed'}</Text></View>
        <Text style={styles.small}>{community.duration}-day round</Text>
      </View>
      {active && <View style={panelStyles.countdown}>
        <Text style={panelStyles.timer}>{timeLeft(community.endsAt! - (snapshot?.serverTime ?? now))}</Text>
        <Text style={styles.small}>Ends {new Intl.DateTimeFormat(undefined, { timeZone: state?.zone || 'UTC', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(community.endsAt!)}</Text>
      </View>}
    </View>
    {community.testing && <Copy small>Private test round · Saved stock unchanged.</Copy>}
    {lobby && !community.testing && <View style={panelStyles.invite}>
      <Text accessibilityRole="header" style={styles.subheading}>Invite your community</Text>
      <Copy small>Share this code so friends can join your round.</Copy>
      <Text selectable style={panelStyles.code}>{community.code}</Text>
      <Button label={copied ? 'Community code copied' : 'Copy community code'} style={{ alignItems: 'center' }} onPress={() => { void copyCode(); }}>{copied ? 'Copied' : 'Copy code'}</Button>
      <Text accessibilityLiveRegion="polite" style={[styles.small, { color: accent }]}>{copyError || (copied ? 'Code copied. Ready to share.' : 'At least two players are needed to start.')}</Text>
    </View>}
    {(active || community.status === 'finished') && <View style={panelStyles.chart}><CompetitiveChart localUserId={snapshot?.user.id} community={community} zone={state?.zone || 'UTC'} /></View>}
    <View style={panelStyles.sectionHeader}><Text accessibilityRole="header" style={panelStyles.playersTitle}>{lobby || community.status === 'cancelled' ? 'Players' : 'Leaderboard'}</Text><Text style={styles.small}>{players.length} {players.length === 1 ? 'player' : 'players'}</Text></View>
    <View style={panelStyles.roster}>{standings.map(player => {
      const isYou = player.id === snapshot?.user.id;
      const placement = !lobby && competitionPlacement(community, player);
      return <View key={player.id} style={[panelStyles.player, isYou && { backgroundColor: colors.surface, borderColor: colors.divider }]}>
        {player.profilePicture ? <Image accessibilityLabel={`${player.name}'s profile picture`} source={{ uri: player.profilePicture }} style={panelStyles.photo} /> : <View accessibilityLabel={`${player.name}'s default profile picture`} style={[panelStyles.photo, panelStyles.avatar]}><Icon name="Account" size={22} color={isYou ? accent : colors.secondary} /></View>}
        <View style={panelStyles.playerDetails}>
          <Text style={panelStyles.playerName}>{player.name}{isYou && <Text style={[styles.small, { color: accent }]}> · You</Text>}{player.left && <Text style={styles.small}> · Left</Text>}</Text>
          <View style={panelStyles.playerMeta}><LeagueBadge rating={player.rating} />{player.id === community.creator && <Text style={styles.small}>Host</Text>}</View>
          {player.title && <Text style={[styles.small, { color: colors.mint, fontWeight: '700' }]}>{player.title}</Text>}
        </View>
        {!lobby && community.status !== 'cancelled' && <View style={panelStyles.scoreColumn}>
          {!!placement && <Text style={styles.small}>#{placement}</Text>}
          <Text style={[panelStyles.score, { color: readableColor(communityPlayerColor(community, player, snapshot?.user.id, colors.accent, isDark), isYou ? colors.surface : colors.background) }]}>{player.progress >= 0 ? '+' : ''}{player.progress.toFixed(2)}%</Text>
        </View>}
      </View>;
    })}</View>
    {community.status === 'finished' && snapshot && <Copy>{competitionImpact(community, snapshot.user.id, snapshot.effects).title}</Copy>}
    {current && (lobby || active) && <View style={panelStyles.actions}>
      {lobby && creator && <><Button label="Start round" disabled={disabled || players.length < 2} textColor={colors.background} style={{ ...panelStyles.action, backgroundColor: community.testing ? colors.highlight : colors.mint }} onPress={() => { void perform('/start'); }}>Start round</Button>{players.length < 2 && <Copy small>{community.testing ? 'Add a test opponent below to start.' : 'Invite at least one more player to start.'}</Copy>}</>}

      <View style={{ flex: 1, gap: 8 }}>
        {confirm === 'leave' ? <>
          <Text accessibilityLiveRegion="polite" style={styles.small}>{community.testing ? 'Leave this test community? Your saved stock stays unchanged.' : active ? 'Leave? Your stock loses 10%.' : creator ? 'Leave and close this lobby?' : 'Leave this community?'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
            <Button quiet disabled={account.busy || saving} style={{ flex: 1, alignItems: 'center' }} onPress={() => setConfirm(null)}>Cancel</Button>
            <Button disabled={disabled} textColor={colors.danger} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider }} onPress={() => { void perform('/leave'); }}>Leave</Button>
          </View>
        </> : <Button quiet disabled={disabled} textColor={colors.danger} style={panelStyles.action} onPress={() => setConfirm('leave')}>Leave community</Button>}
      </View>
    </View>}
    {current && snapshot?.linkedRun && run && run.id !== snapshot.linkedRun && !(binding?.localRun === run.id && binding.serverRun === snapshot.linkedRun) && <Button quiet disabled={disabled} onPress={() => setConfirm('attach')}>Use account progress on this device</Button>}
    {confirm === 'attach' && <Confirm title="Use account progress?" action="Connect this device" onCancel={() => setConfirm(null)} onConfirm={async () => { if (await update(s => { if (s.competitive?.snapshot?.linkedRun && run) s.competitive.binding = { localRun: run.id, serverRun: s.competitive.snapshot.linkedRun, from: s.competitive.snapshot.serverTime }; })) setConfirm(null); }}>Only future completions will count toward the account’s existing run. Confirmed stock: {money(snapshot?.personalValue ?? 0)}.</Confirm>}
  </View>;
}

const createPanelStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  content: { gap: 40 },
  roundHeader: { gap: 26, paddingTop: 12, paddingBottom: 36, borderBottomWidth: 1, borderBottomColor: colors.divider },
  chart: { paddingBottom: 36, borderBottomWidth: 1, borderBottomColor: colors.divider },
  name: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: -1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  countdown: { alignItems: 'center', gap: 14, paddingVertical: 28 },
  timer: { color: colors.highlight, fontSize: 40, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'], textAlign: 'center' },
  invite: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.divider, borderRadius: 16, padding: 28, gap: 20 },
  code: { color: colors.highlight, fontSize: 28, fontWeight: '700', letterSpacing: 2, paddingVertical: 14 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  playersTitle: { color: colors.text, fontSize: 26, fontWeight: '700', letterSpacing: -.6 },
  roster: { gap: 16, marginTop: -16 },
  player: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, minHeight: 108, paddingHorizontal: 12, paddingVertical: 24, borderWidth: 1, borderColor: 'transparent', borderRadius: 16 },
  playerDetails: { flex: 1, minWidth: 100, gap: 12 },
  playerName: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  playerMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.surface },
  scoreColumn: { alignItems: 'flex-end', gap: 8, marginLeft: 'auto' },
  score: { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  photo: { width: 44, height: 44, borderRadius: 22 },
  actions: { gap: 20, paddingTop: 32, borderTopWidth: 1, borderTopColor: colors.divider },
  action: { alignItems: 'center', minHeight: 52, paddingHorizontal: 12 },
});
