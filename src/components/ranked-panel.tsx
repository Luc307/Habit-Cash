import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Animated, Easing, Image, Modal, Platform, Pressable, Text, View } from 'react-native';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, type ImagePickerAsset } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { useRanked } from '../data/ranked';
import { CHALLENGES, type EvidencePhoto, type RankedEvidence, type RankedMatch, type RankedSnapshot } from '../domain/ranked';
import { rankedCommunity, rankedObjectives } from '../domain/ranked-progress';
import { timeLeft } from '../domain/time-left';
import { Button, Copy, Divider, Icon, useTheme } from './ui';
import { LeagueBadge } from './league-badge';
import { LeagueJourney, LeagueOverview } from './league-journey';
import { CompetitiveChart } from './competitive-chart';
import { RankedDevTools } from './ranked-dev-tools';
import { rankedTestMatch, rankedTestProgress, rankedTestFinish, rankedTestUpload } from '../domain/ranked-testing';
import { useReducedMotion } from './motion';
import { useFeedback } from './feedback';
import { CompetitionCutscene } from './competition-cutscene';
import { pendingRankedResult, rankedResultRating } from '../domain/ranked-result';

async function preparePhoto(asset: ImagePickerAsset) {
  if (!asset.width || !asset.height) throw Error('This photo could not be opened. Try again.');
  const context = ImageManipulator.manipulate(asset.uri);
  try {
    const image = await context.resize(asset.width >= asset.height ? { width: Math.min(asset.width, 1280) } : { height: Math.min(asset.height, 1280) }).renderAsync();
    try {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: .65, base64: true });
      if (!saved.base64 || saved.base64.length > 1_499_000) throw Error('This photo is too large. Take a simpler photo and try again.');
      return `data:image/jpeg;base64,${saved.base64}`;
    } finally { image.release(); }
  } finally { context.release(); }
}

export function RankedPanel() {
  const { styles, colors } = useTheme(), account = useCompetitive(), { state, update } = useStore();
  const ranked = useRanked();
  const [testSnapshot, setTestSnapshot] = useState<RankedSnapshot | null>(null);
  const [testPhotos, setTestPhotos] = useState<Record<string, string>>({});
  const [testResultDismissed, setTestResultDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const snapshot = testSnapshot ?? ranked.snapshot;
  const [journey, setJourney] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ match: string; slot: number; completion?: string; caption: string; photo: string } | null>(null);
  const [processing, setProcessing] = useState(false), [notice, setNotice] = useState('');
  const [feedCount, setFeedCount] = useState(10);
  const owner = account.signedIn ? state?.competitive?.account : undefined;
  const ownerRef = useRef(owner);
  useEffect(() => { ownerRef.current = owner; }, [owner]);
  const serverTime = state?.competitive?.snapshot?.serverTime;
  const [now, setNow] = useState(() => serverTime ?? Date.now());
  useFocusEffect(useCallback(() => {
    const receivedAt = Date.now(), start = serverTime ?? receivedAt;
    setNow(start);
    const timer = setInterval(() => setNow(start + Date.now() - receivedAt), 1000);
    return () => clearInterval(timer);
  }, [serverTime]));
  const match = snapshot?.match, me = match?.players.find(player => player.id === owner);
  const result = pendingRankedResult(snapshot, testSnapshot ? testResultDismissed ? ['ranked:private-test'] : [] : state?.competitive?.dismissedResults);
  const exitResult = async () => {
    if (!result || !owner) return false;
    if (testSnapshot) { setTestResultDismissed(true); return true; }
    return update(s => {
      if (s.competitive?.account !== owner) return;
      s.competitive.dismissedResults = [...new Set([...(s.competitive.dismissedResults ?? []), `ranked:${result.id}`])];
    });
  };
  const disabled = ranked.busy || processing || account.offline || !account.ready;
  const objectives = state && match ? rankedObjectives(state, match, now) : [];
  const selectedObjective = objectives.find(row => row.completion?.id === selected);
  const canUpload = match?.status === 'active' && !me?.left && now < match.endsAt;
  const slot = match ? Math.max(0, ...match.evidence.filter(item => item.user === owner).map(item => item.slot)) + 1 : 1;
  const act = async (path: string, body: Record<string, unknown> = {}) => {
    if (!testSnapshot) return ranked.act(path, body);
    if (path === '/ranked/submit' && owner && typeof body.photo === 'string') {
      try {
        const completion = state?.completions.find(c => c.id === body.completion);
        if (!completion) throw Error('This completion is no longer available.');
        const next = rankedTestUpload(testSnapshot, owner, completion, String(body.caption ?? ''), now);
        const evidence = next.match!.evidence.find(e => e.user === owner && e.completion === completion.id)!;
        setTestPhotos(current => ({ ...current, [evidence.id]: body.photo as string }));
        setTestSnapshot(next); setNotice('Test evidence added. Photo stays on this device until you exit test mode or reload.');
        return true;
      } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not add test evidence.'); return false; }
    }
    setNotice('Flagging is available in real rounds. Test photos stay on this device.'); return false;
  };
  const capture = async (camera: boolean) => {
    if (!match || !canUpload || disabled) return;
    const expected = owner;
    setNotice(''); setProcessing(true);
    try {
      if (camera && Platform.OS !== 'web' && !(await requestCameraPermissionsAsync()).granted) {
        setNotice('Allow camera access in your device settings, or choose an existing photo.'); return;
      }
      const options = { mediaTypes: ['images'] as ('images')[], quality: .8, exif: false };
      const result = await (camera ? launchCameraAsync(options) : launchImageLibraryAsync(options));
      if (result.canceled) return;
      const photo = await preparePhoto(result.assets[0]);
      if (ownerRef.current === expected) setDraft({ match: match.id, slot, completion: selected ?? undefined, caption: selectedObjective?.item.title ?? 'Completed objective', photo });
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open this photo. Try again.'); }
    finally { setProcessing(false); }
  };
  if (!snapshot) return <View style={{ gap: 16 }}>{ranked.error ? <><Copy>{ranked.error}</Copy><Button onPress={() => { void ranked.refresh(); }}>Retry</Button></> : <ActivityIndicator accessibilityLabel="Loading competitive" color={colors.accent} />}</View>;
  const feed = [...(match?.evidence ?? [])].sort((a, b) => b.at - a.at || b.slot - a.slot);
  return <View style={{ gap: match ? 20 : 32 }}>
    {!match && <LeagueOverview rating={snapshot.rating} onPress={() => setJourney(true)} />}
    {(ranked.busy || processing) && <ActivityIndicator accessibilityLabel={processing ? 'Preparing photo' : 'Saving competitive action'} color={colors.accent} />}
    {notice ? <Text accessibilityLiveRegion="polite" style={styles.small}>{notice}</Text> : null}
    {ranked.error ? <View accessibilityRole="alert" style={{ gap: 8 }}><Copy>{ranked.error}</Copy><Button quiet onPress={() => { void ranked.refresh(); }}>Refresh</Button></View> : null}
    {match ? <>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.heading, { textAlign: 'center', fontVariant: ['tabular-nums'] }]}>{timeLeft((match.status === 'review' ? match.reviewEndsAt : match.endsAt) - now)}{match.status === 'review' ? ' to flag' : ''}</Text>
      <Divider tight />
      <CompetitiveChart community={rankedCommunity(match, now)} zone={state?.zone || 'UTC'} localUserId={owner} growthOnly />
      <Text accessibilityRole="header" style={styles.heading}>Leaderboard</Text>
      <View>{match.players.map((player, index) => <View key={player.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 12, borderBottomWidth: index < match.players.length - 1 ? 1 : 0, borderBottomColor: colors.divider }}>
        <Text style={styles.buttonText}>{player.rank ?? 1 + match.players.filter(other => other.score > player.score).length}.</Text>
        <View style={{ flex: 1, gap: 5 }}><Text style={styles.buttonText}>{player.name}{player.id === owner ? ' · You' : ''}{player.left ? ' · Left' : ''}</Text><LeagueBadge rating={player.rating} /></View>
        <Text style={[styles.subheading, { fontVariant: ['tabular-nums'] }]}>+{player.score}%</Text>
      </View>)}</View>
      <Text accessibilityRole="header" style={[styles.subheading, { marginTop: 24 }]}>Your objectives</Text>
      <Copy small>Complete objectives normally. Upload a photo here to earn competition progress. Photos and objective names are shared with both opponents.</Copy>
      {!objectives.length && <Copy small>Your completed objectives will appear here.</Copy>}
      {objectives.map(({ item, completion }, index) => {
        const evidence = match.evidence.find(e => e.user === owner && e.completion === completion.id);
        return <View key={completion.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8, borderBottomWidth: index < objectives.length - 1 ? 1 : 0, borderBottomColor: colors.divider, opacity: evidence ? .45 : 1 }}>
          <Text style={[styles.buttonText, { flex: 1 }]}>{item.title}</Text>
          <Text style={styles.small}>{stamp(completion.recordedAt ?? completion.at, false)}</Text>
          {evidence ? <EvidenceImage key={evidence.id} evidence={evidence} preview={testPhotos[evidence.id]} thumbnail /> : <Pressable accessibilityRole="button" accessibilityLabel={`Photo options for ${item.title}`} accessibilityState={{ disabled: disabled || !canUpload, expanded: selected === completion.id }} disabled={disabled || !canUpload} onPress={() => { setSelected(completion.id); setDraft(null); }} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: canUpload ? 1 : .4 }}><Icon name="Camera" /></Pressable>}
        </View>;
      })}
      {selected && canUpload && !draft && <View style={{ gap: 12 }}>
        <Text style={styles.buttonText}>{selectedObjective?.item.title ?? 'Photo evidence'}</Text>
        {match.challenge !== 'habits' && <Copy small>Include photo code {me?.code}-{slot}.</Copy>}
        <View style={{ flexDirection: 'row', gap: 10 }}><Button style={{ flex: 1 }} disabled={disabled} onPress={() => { void capture(true); }}>Take photo</Button><Button style={{ flex: 1 }} disabled={disabled} onPress={() => { void capture(false); }}>Upload photo</Button></View>
        <Button quiet disabled={disabled} onPress={() => setSelected(null)}>Cancel</Button>
      </View>}
      {draft?.match === match.id && <View style={{ gap: 12 }}>
        <Image accessibilityLabel="Your evidence preview" source={{ uri: draft.photo }} style={{ width: '100%', height: 280, borderRadius: 12 }} resizeMode="contain" />
        <Button disabled={disabled || !canUpload} onPress={async () => {
          if (!testSnapshot && !await account.refresh()) { setNotice('Progress is still syncing. Try uploading again.'); return; }
          if (await act('/ranked/submit', { ...draft, requestId: `photo:${draft.match}:${owner}:${draft.completion ?? draft.slot}` })) { setDraft(null); setSelected(null); }
        }}>Upload evidence</Button>
        <Button quiet disabled={disabled} onPress={() => setDraft(null)}>Choose another photo</Button>
        <Button quiet disabled={disabled} onPress={() => { setDraft(null); setSelected(null); }}>Cancel</Button>
      </View>}
      <Text accessibilityRole="header" style={[styles.subheading, { marginTop: 24 }]}>Feed</Text>
      {!feed.length && <Copy small>Uploaded evidence appears here, newest first.</Copy>}
      {feed.slice(0, feedCount).map(evidence => <EvidencePost key={evidence.id} evidence={evidence} preview={testPhotos[evidence.id]} match={match} owner={owner} disabled={disabled || !!me?.left || now >= match.reviewEndsAt} onFlag={() => { void act('/ranked/vote', { evidence: evidence.id, valid: !!evidence.flagged }); }} />)}
      {feed.length > feedCount && <Button quiet onPress={() => setFeedCount(count => count + 10)}>Load more</Button>}
    </> : <FindMatchButton disabled={disabled} searching={!!snapshot.queue} onPress={() => { if (!snapshot.queue) void ranked.enableNotifications(); void act(snapshot.queue ? '/ranked/cancel' : '/ranked/queue'); }} />}
    <RankedDevTools testing={!!testSnapshot} match={testSnapshot?.match ?? null} disabled={disabled} onCreate={() => { if (owner) { setTestResultDismissed(false); setTestPhotos({}); setDraft(null); setSelected(null); setTestSnapshot(rankedTestMatch(owner, snapshot.rating, now)); } }} onProgress={user => setTestSnapshot(current => current ? rankedTestProgress(current, user, now) : current)} onFinish={() => { setTestSnapshot(current => current ? rankedTestFinish(current) : current); setTestPhotos({}); }} onReset={() => { setTestSnapshot(null); setTestPhotos({}); setDraft(null); setSelected(null); setNotice(''); }} />
    {focused && result && owner && <Modal visible presentationStyle="fullScreen" animationType="none" onRequestClose={() => { void exitResult(); }}>
      <CompetitionCutscene key={result.id} community={rankedCommunity(result, result.reviewEndsAt)} userId={owner} effects={[]} rating={rankedResultRating(snapshot, owner, !!testSnapshot)} eloChanges={Object.fromEntries(result.players.map(player => [player.id, player.change ?? 0]))} onFinish={exitResult}>
        <CompetitiveChart community={rankedCommunity(result, result.reviewEndsAt)} zone={state?.zone || 'UTC'} localUserId={owner} growthOnly />
      </CompetitionCutscene>
    </Modal>}
    {journey && <LeagueJourney rating={snapshot.rating} onClose={() => setJourney(false)}>
      {snapshot.history.length > 0 && <View style={{ gap: 14 }}><Divider tight /><Text style={styles.subheading}>Recent matches</Text>{snapshot.history.map(result => {
        const player = result.players.find(p => p.id === owner);
        return <View key={result.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}><View style={{ flex: 1, gap: 6 }}><Text style={styles.buttonText}>{CHALLENGES.find(c => c.id === result.challenge)?.name ?? 'Competitive'}</Text><Text style={styles.small}>{result.status === 'cancelled' ? 'Cancelled' : `Place ${player?.rank} · +${player?.score ?? 0}%`}</Text></View><Text style={styles.buttonText}>{(player?.change ?? 0) > 0 ? '+' : ''}{player?.change ?? 0} Elo</Text></View>;
      })}</View>}
    </LeagueJourney>}
  </View>;
}

function stamp(at: number, date = true) { return new Date(at).toLocaleString('en-GB', { ...(date ? { month: 'short', day: 'numeric' } as const : {}), hour: '2-digit', minute: '2-digit' }); }

function EvidenceImage({ evidence, preview, thumbnail = false }: { evidence: RankedEvidence; preview?: string; thumbnail?: boolean }) {
  const account = useCompetitive(), { colors, styles } = useTheme();
  const [photo, setPhoto] = useState(''), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  useEffect(() => {
    if (preview) return;
    let active = true;
    void account.request<EvidencePhoto>(`/ranked/photo/${evidence.id}`).then(result => { if (active) { setPhoto(result.photo); setError(''); } }).catch(error => { if (active) setError(error instanceof Error ? error.message : 'Photo unavailable.'); });
    return () => { active = false; };
    // Only reload when evidence changes or Retry is tapped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evidence.id, preview, retry]);
  const size = thumbnail ? { width: 48, height: 48, borderRadius: 10 } as const : { width: '100%' as const, aspectRatio: 4 / 3, borderRadius: 12 };
  return preview || photo ? <Image accessibilityLabel={evidence.caption || 'Uploaded objective evidence'} source={{ uri: preview || photo }} resizeMode={thumbnail ? 'cover' : 'contain'} style={[size, { backgroundColor: colors.surface, opacity: evidence.status === 'rejected' ? .35 : 1 }]} /> : <View style={[size, { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 8 }]}>{error ? thumbnail ? <Icon name="Camera" color={colors.secondary} /> : <><Text style={styles.small}>{error}</Text><Button quiet onPress={() => setRetry(value => value + 1)}>Retry photo</Button></> : <ActivityIndicator accessibilityLabel="Loading evidence photo" color={colors.accent} />}</View>;
}

function EvidencePost({ evidence, preview, match, owner, disabled, onFlag }: { evidence: RankedEvidence; preview?: string; match: RankedMatch; owner?: string; disabled: boolean; onFlag: () => void }) {
  const { colors, styles } = useTheme();
  const player = match.players.find(player => player.id === evidence.user), rejected = evidence.status === 'rejected';
  return <View style={{ borderWidth: 1, borderColor: colors.divider, borderRadius: 14, padding: 14, gap: 12, backgroundColor: colors.surface }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, gap: 4, opacity: rejected ? .5 : 1 }}><Text style={styles.buttonText}>{player?.name}{evidence.user === owner ? ' · You' : ''}</Text><Text style={styles.small}>{evidence.caption || 'Completed objective'}</Text></View>
      <Text style={styles.small}>{stamp(evidence.at, false)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${evidence.flagged ? 'Remove flag' : 'Flag evidence'}, ${evidence.flags} of 2 flags`} accessibilityState={{ disabled: disabled || evidence.user === owner, selected: evidence.flagged }} disabled={disabled || evidence.user === owner} onPress={onFlag} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 }}><Icon name="Flag" color={evidence.flagged ? colors.danger : colors.secondary} size={19} /><Text style={[styles.small, { color: evidence.flagged ? colors.danger : colors.secondary }]}>{evidence.flags}/2</Text></Pressable>
    </View>
    <EvidenceImage evidence={evidence} preview={preview} />
    <View style={{ gap: 4, opacity: rejected ? .5 : 1 }}><Text style={styles.small}>Completed {stamp(evidence.completedAt ?? evidence.at)}</Text><Text style={styles.small}>Evidence uploaded {stamp(evidence.at)}</Text><Text style={[styles.small, { color: rejected ? colors.secondary : colors.accent }]}>{rejected ? 'Flagged by both opponents · Credit removed' : `+${evidence.reward ?? 1}% competition progress`}</Text></View>
  </View>;
}

function FindMatchButton({ disabled, searching, onPress }: { disabled: boolean; searching: boolean; onPress: () => void }) {
  const { colors } = useTheme(), reduced = useReducedMotion(), feedback = useFeedback();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (value: number) => Animated.timing(scale, { toValue: value, duration: reduced ? 0 : 140, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
  return <Animated.View style={{ transform: [{ scale }], opacity: disabled ? .5 : 1 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={searching ? 'Cancel search' : 'Find opponents'} accessibilityState={{ disabled, busy: searching }} disabled={disabled} onPressIn={() => press(.975)} onPressOut={() => press(1)} onPress={() => { feedback('tap'); onPress(); }} style={{ minHeight: 78, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 22, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 12, boxShadow: '0 8px 20px #1766CE26' }}>
      {searching ? <ActivityIndicator color="#FFFFFF" /> : <Icon name="Competitive" size={28} color="#FFFFFF" />}
      <View style={{ flex: 1, gap: 3 }}><Text style={{ color: '#FFFFFF', fontSize: 19, fontWeight: '700', letterSpacing: -.4 }}>{searching ? 'Finding opponents' : 'Find opponents'}</Text>{searching && <Text style={{ color: '#FFFFFF', fontSize: 13 }}>Cancel search</Text>}</View>
      {searching && <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: '#FFFFFF', opacity: .85, fontSize: 11, lineHeight: 16 }}>you will be notified once opponents have been found</Text>}
      {!searching && <Icon name="Chevron" size={22} color="#FFFFFF" />}
    </Pressable>
  </Animated.View>;
}
