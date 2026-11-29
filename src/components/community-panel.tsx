import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { setStringAsync } from 'expo-clipboard';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { isSimulatedOpponent, type Community } from '../domain/competitive';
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
  const practice = community.players.some(player => isSimulatedOpponent(player.id));
  const creator = snapshot?.user.id === community.creator;
  const players = community.players.filter(player => !player.left);
  const accent = readableColor(colors.accent, colors.background);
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
      {community.testing && <Copy small>Private test round · Saved stock unchanged.</Copy>}
      {practice && (lobby || active) && <Text accessibilityLiveRegion="polite" style={[styles.small, { textAlign: 'center' }]}>{lobby
        ? 'Start with this simulated opponent for a practice round with no stock rewards or penalties.'
        : 'Practice round with a simulated opponent. Results carry no stock rewards or penalties.'}</Text>}
      {lobby && !community.testing && <>
        <View style={panelStyles.invite}>
          <Text selectable accessibilityLabel={`Community code: ${community.code}`} style={panelStyles.code}>{community.code}</Text>
          <Button quiet label={copied ? 'Community code copied' : 'Copy community code'}
            onPress={() => { void copyCode(); }}>{copied ? 'Copied' : 'Copy code'}</Button>
        </View>
        {(copyError || copied) && <Text accessibilityLiveRegion="polite" style={[styles.small, { color: copyError ? colors.highlight : accent }]}>{copyError || 'Code copied.'}</Text>}
      </>}
    </View>
    {(active || community.status === 'finished') && <View style={panelStyles.chart}><CompetitiveChart localUserId={snapshot?.user.id} community={community} zone={state?.zone || 'UTC'} /></View>}
    <View style={panelStyles.sectionHeader}><Text accessibilityRole="header" style={panelStyles.playersTitle}>{lobby || community.status === 'cancelled' ? 'Players' : 'Leaderboard'}</Text><Text style={styles.small}>{players.length} {players.length === 1 ? 'player' : 'players'}</Text></View>
    <View style={panelStyles.roster}>{standings.map(player => {
      const isYou = player.id === snapshot?.user.id;
      const placement = !lobby && competitionPlacement(community, player);
      return <View key={player.id} style={panelStyles.player}>
        {player.profilePicture ? <Image accessibilityLabel={`${player.name}'s profile picture`} source={{ uri: player.profilePicture }} style={panelStyles.photo} /> : <View accessibilityLabel={`${player.name}'s default profile picture`} style={[panelStyles.photo, panelStyles.avatar]}><Icon name="Account" size={22} color={isYou ? accent : colors.secondary} /></View>}
        <View style={panelStyles.playerDetails}>
          <Text style={panelStyles.playerName}>{player.name}{isYou && <Text style={[styles.small, { color: accent }]}> · You</Text>}{player.left && <Text style={styles.small}> · Left</Text>}</Text>
          <View style={panelStyles.playerMeta}><LeagueBadge rating={player.rating} />{player.id === community.creator && <Text style={styles.small}>Host</Text>}</View>
          {player.title && <Text style={[styles.small, { color: colors.mint, fontWeight: '700' }]}>{player.title}</Text>}
        </View>
        {!lobby && community.status !== 'cancelled' && <View style={panelStyles.scoreColumn}>
          {!!placement && <Text style={styles.small}>#{placement}</Text>}
          <Text style={[panelStyles.score, { color: readableColor(communityPlayerColor(community, player, snapshot?.user.id, colors.accent, isDark), colors.background) }]}>{player.progress >= 0 ? '+' : ''}{player.progress.toFixed(2)}%</Text>
        </View>}
      </View>;
    })}</View>
    {community.status === 'finished' && snapshot && <Copy>{competitionImpact(community, snapshot.user.id, snapshot.effects).title}</Copy>}
    {current && (lobby || active) && <View style={panelStyles.actions}>
      {lobby && creator && <><Button label="Start round" disabled={disabled || players.length < 2} primary style={panelStyles.action} onPress={() => { void perform('/start'); }}>Start round</Button>{players.length < 2 && <Copy small>{community.testing ? 'Add a test opponent below to start.' : 'Invite another player or wait for a simulated opponent.'}</Copy>}</>}

      <View style={{ flex: 1, gap: 8 }}>
        {confirm === 'leave' ? <>
          <Text accessibilityLiveRegion="polite" style={styles.small}>{community.testing ? 'Leave this test community? Your saved stock stays unchanged.' : active ? practice ? 'Leave this practice round? There is no stock penalty.' : 'Leave? Your stock loses 10%.' : creator ? 'Leave and close this lobby?' : 'Leave this community?'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12 }}>
            <Button quiet disabled={account.busy || saving} style={{ flex: 1, alignItems: 'center' }} onPress={() => setConfirm(null)}>Cancel</Button>
            <Button disabled={disabled} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.dangerSurface, borderColor: colors.divider }} onPress={() => { void perform('/leave'); }}>Leave</Button>
          </View>
        </> : <Button quiet disabled={disabled} style={panelStyles.action} onPress={() => setConfirm('leave')}>Leave community</Button>}
      </View>
    </View>}
    {current && snapshot?.linkedRun && run && run.id !== snapshot.linkedRun && !(binding?.localRun === run.id && binding.serverRun === snapshot.linkedRun) && <Button quiet disabled={disabled} onPress={() => setConfirm('attach')}>Use account progress on this device</Button>}
    {confirm === 'attach' && <Confirm title="Use account progress?" action="Connect this device" onCancel={() => setConfirm(null)} onConfirm={async () => { if (await update(s => { if (s.competitive?.snapshot?.linkedRun && run) s.competitive.binding = { localRun: run.id, serverRun: s.competitive.snapshot.linkedRun, from: s.competitive.snapshot.serverTime }; })) setConfirm(null); }}>Only future completions will count toward the account’s existing run. Confirmed stock: {money(snapshot?.personalValue ?? 0)}.</Confirm>}
  </View>;
}

const createPanelStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  content: { gap: 34 },
  roundHeader: { gap: 12, alignItems: 'center', paddingTop: 8, paddingBottom: 22, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  chart: { paddingBottom: 14 },
  name: { width: '100%', color: colors.orange, fontSize: 46, textAlign: 'center', fontWeight: '800', letterSpacing: -1.3 },
  statusRow: { width: '100%', flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  countdown: { alignItems: 'center', gap: 5, paddingTop: 12 },
  timer: { color: colors.accent, fontSize: 34, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'], textAlign: 'center' },
  invite: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' },
  code: { color: colors.text, fontSize: 23, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 1.5 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  playersTitle: { color: colors.text, fontSize: 26, fontWeight: '700', letterSpacing: -.6 },
  roster: { marginTop: -20 },
  player: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  playerDetails: { flex: 1, minWidth: 100, gap: 4 },
  playerName: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  playerMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.divider },
  scoreColumn: { alignItems: 'flex-end', gap: 8, marginLeft: 'auto' },
  score: { fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  photo: { width: 44, height: 44, borderRadius: 22 },
  actions: { gap: 18 },
  action: { alignItems: 'center', minHeight: 46, paddingHorizontal: 16 },
});
