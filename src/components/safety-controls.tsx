import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { View } from 'react-native';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { id } from '../domain/model';
import { Button, Copy, Confirm, Heading, Field, useTheme } from './ui';

type Safety = { policy: string; accepted: boolean; blocks: { id: string; name: string }[]; playersLimited: boolean; players: { id: string; name: string }[]; photos: { id: string; user: string; caption: string; at: number }[] };
const reasons = [
  ['sexual-content', 'Sexual content'], ['child-safety', 'Child safety'], ['violence', 'Violence or dangerous content'],
  ['harassment', 'Harassment'], ['privacy', 'Private information'], ['spam', 'Spam'], ['other', 'Other safety concern'],
];
export function SafetyCenter() {
  const { state } = useStore();
  const account = useCompetitive();
  const owner = account.signedIn ? state?.competitive?.account : undefined;
  return <SafetySession key={owner ?? 'signed-out'} owner={owner} />;
}
function SafetySession({ owner }: { owner?: string }) {
  const account = useCompetitive();
  const { colors } = useTheme();
  const [data, setData] = useState<Safety | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false), [target, setTarget] = useState<{ user: string; name: string; evidence?: string } | null>(null);
  const [search, setSearch] = useState('');
  useEffect(() => {
    let active = true;
    if (owner) void account.request<Safety>('/safety/me').then(next => { if (active) setData(next); }).catch(() => { if (active) setMessage('Content rules could not load. Reopen this screen to retry.'); });
    return () => { active = false; };
    // Requests use the current signed-in account; sign-out unmounts account views.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);
  const act = async (path: string, body: Record<string, unknown>) => {
    setBusy(true); setMessage('');
    try { setData(await account.request<Safety>(path, { ...body, requestId: id() })); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save. Retry.'); }
    finally { setBusy(false); }
  };
  if (!owner) return <Copy small>Sign in to report a player, accept the content rules or manage blocks.</Copy>;
  return <View style={{ gap: 8 }}>
    <Link href="/content-rules" style={{ color: colors.text, textDecorationLine: 'underline', minHeight: 48, paddingVertical: 12 }}>Content rules and photo safety</Link>
    {data && !data.accepted && <><Copy small>Before joining or sharing, read the content rules. Never share faces, private documents, location details, sexual content or sensitive habit information.</Copy><Button disabled={busy} onPress={() => { void act('/safety/accept', { policy: data.policy }); }}>I accept the content rules</Button></>}
    {data?.accepted && <Copy small>Content rules accepted.</Copy>}
    <Heading>Reporting and blocking</Heading>
    <Copy small>Report a player or an uploaded photo here. Safety reports are private and do not affect scoring flags.</Copy>
    <Button quiet disabled={!data} onPress={() => { setReporting(!reporting); setTarget(null); }}>Report a player or photo</Button>
    {reporting && data && !target && <>
      <Field label="Find a player by account name" value={search} onChangeText={setSearch} maxLength={24} autoCapitalize="none" autoCorrect={false} />
      <Button quiet disabled={busy} onPress={async () => { setBusy(true); try { setData(await account.request<Safety>('/safety/me?search=' + encodeURIComponent(search))); setMessage(''); } catch (error) { setMessage(error instanceof Error ? error.message : 'Search failed. Retry.'); } finally { setBusy(false); } }}>Find player</Button>
      {data.playersLimited && <Copy small>Showing 100 players. Search by account name to find another player.</Copy>}
      {!data.players.length && <Copy small>Players you meet in Community or Competitive will appear here.</Copy>}
      {data.players.map(player => <Button quiet key={player.id} onPress={() => setTarget({ user: player.id, name: player.name })}>{player.name}</Button>)}
      {data.photos.length > 0 && <Copy small>Recent shared photos</Copy>}
      {data.photos.map(photo => <Button quiet key={photo.id} onPress={() => setTarget({ user: photo.user, name: data.players.find(player => player.id === photo.user)?.name ?? 'player', evidence: photo.id })}>{photo.caption || 'Photo'} · {new Date(photo.at).toLocaleDateString()}</Button>)}
    </>}
    {reporting && target && <><PlayerSafety key={target.evidence ?? target.user} {...target} onChange={() => { void account.request<Safety>('/safety/me').then(setData).catch(() => setMessage('Saved. Reopen this screen to refresh blocks.')); }} /><Button quiet onPress={() => setTarget(null)}>Choose another player or photo</Button></>}
    <Heading>Blocked players</Heading>
    {data && !data.blocks.length && <Copy small>No blocked players.</Copy>}
    {data?.blocks.map(player => <Button key={player.id} quiet disabled={busy} onPress={() => { void act('/safety/block', { user: player.id, blocked: false }); }}>Unblock {player.name}</Button>)}
    {message ? <Copy small>{message}</Copy> : null}
  </View>;
}

export function PlayerSafety({ user, name, evidence, onChange }: { user: string; name?: string; evidence?: string; onChange?: () => void }) {
  const account = useCompetitive();
  const [open, setOpen] = useState(false), [block, setBlock] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [requestId, setRequestId] = useState(id);
  const act = async (path: string, body: Record<string, unknown>) => {
    if (busy) return; setBusy(true); setMessage('');
    try {
      await account.request(path, { ...body, user, requestId });
      setOpen(false); setBlock(false); setRequestId(id());
      setMessage(path === '/safety/report' ? 'Safety report sent for review. Scoring is unchanged. You can also block this player.' : 'Player blocked. Shared ranked match cancelled without penalties.');
      onChange?.(); void account.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save. Retry.'); }
    finally { setBusy(false); }
  };
  return <View style={{ gap: 6 }}>
    <Button quiet disabled={busy} onPress={() => { setOpen(!open); setBlock(false); setRequestId(id()); }}>Report or block {name ?? 'player'}</Button>
    {open && <><Copy small>Safety reports go to moderation. Use the flag button only for scoring disputes.</Copy>{reasons.map(([reason, label]) => <Button key={reason} quiet disabled={busy} onPress={() => { void act('/safety/report', { reason, ...(evidence ? { evidence } : {}) }); }}>{label}</Button>)}<Button disabled={busy} onPress={() => { setBlock(true); setRequestId(id()); }}>Block player</Button><Button quiet onPress={() => setOpen(false)}>Cancel</Button></>}
    {block && <Confirm title="Block this player?" action="Block player" onCancel={() => setBlock(false)} onConfirm={() => { void act('/safety/block', { blocked: true }); }}>Hide each other’s shared content and avoid future matches. Your shared ranked match will be cancelled without rating penalties. Manage blocks on this screen.</Confirm>}
    {message ? <Copy small>{message}</Copy> : null}
  </View>;
}
