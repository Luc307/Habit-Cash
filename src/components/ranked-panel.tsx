import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, StyleSheet, AppState, Image, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync, type ImagePickerAsset } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useCompetitive } from '../data/competitive';
import { useStore } from '../data/store';
import { useRanked } from '../data/ranked';
import { CHALLENGES, rankedStart, type EvidencePhoto, type RankedEvidence, type RankedMatch, type RankedSnapshot } from '../domain/ranked';
import { rankedCommunity, rankedObjectives } from '../domain/ranked-progress';
import { isSimulatedOpponent } from '../domain/competitive';
import { complete, done, versionAt, type Completion } from '../domain/model';
import { CategoryIcon } from './action-card';
import { readableColor } from './color';
import { Button, Copy, Divider, Icon, Screen, useTheme } from './ui';
import { LeagueBadge } from './league-badge';
import { LeagueJourney, LeagueOverview } from './league-journey';
import { CompetitiveChart } from './competitive-chart';
import { RankedDevTools } from './ranked-dev-tools';
import { rankedTestMatch, rankedTestProgress, rankedTestFinish, rankedTestUpload, rankedTestState, rankedTestStart } from '../domain/ranked-testing';
import { useReducedMotion } from './motion';
import { CompetitionDialog, CompetitionEmblem, CompetitionTab, useDeveloperShortcut } from './competition-tab';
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

export function RankedPanel({ switcher, requestedResult, back }: { switcher: ReactNode; requestedResult?: string; back?: boolean }) {
  const { styles, colors } = useTheme(), account = useCompetitive(), { state, update, act: saveObjective } = useStore();
  const ranked = useRanked();
  const [testSnapshot, setTestSnapshot] = useState<RankedSnapshot | null>(null);
  const uploadLock = useRef(false);
  const [testCompletions, setTestCompletions] = useState<Completion[]>([]);
  const [testPhotos, setTestPhotos] = useState<Record<string, string>>({});
  const [testResultDismissed, setTestResultDismissed] = useState(false);
  const [openedResult, setOpenedResult] = useState<{ match: RankedMatch; rating: ReturnType<typeof rankedResultRating> } | null>(null);
  const [closedLink, setClosedLink] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const snapshot = testSnapshot ?? ranked.snapshot;
  const [journey, setJourney] = useState(false);
  const [dialog, setDialog] = useState<'tools' | null>(null);
  const openTools = useCallback(() => setDialog('tools'), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ match: string; slot: number; completion?: string; item?: string; date?: string; caption: string; photo: string } | null>(null);
  const [processing, setProcessing] = useState(false), [notice, setNotice] = useState('');
  const [feedCount, setFeedCount] = useState(10);
  const owner = account.signedIn ? state?.competitive?.account : undefined;
  const ownerRef = useRef(owner);
  useEffect(() => { ownerRef.current = owner; }, [owner]);
  const serverTime = state?.competitive?.snapshot?.serverTime;
  const clock = useRef({ at: 0, receivedAt: 0 });
  useEffect(() => { clock.current = { at: serverTime ?? Date.now(), receivedAt: Date.now() }; }, [serverTime]);
  const [now, setNow] = useState(() => serverTime ?? Date.now());
  useFocusEffect(useCallback(() => {
    const tick = () => setNow(clock.current.at + Date.now() - clock.current.receivedAt);
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []));
  const match = snapshot?.match, me = match?.players.find(player => player.id === owner);
  const practice = match?.players.some(player => isSimulatedOpponent(player.id));
  const realOpponent = practice && match?.players.some(player => player.id !== owner && !isSimulatedOpponent(player.id));
  const dismissed = testSnapshot ? testResultDismissed ? ['ranked:private-test'] : [] : state?.competitive?.dismissedResults;
  const linkedResult = !testSnapshot && requestedResult !== closedLink && snapshot?.history.find(result => result.id === requestedResult && result.status === 'finished');
  const unreadResult = !testSnapshot && snapshot?.history.find(result => ranked.unreadResultIds.includes(result.id));
  const waitingResult = unreadResult ?? pendingRankedResult(snapshot, dismissed);
  const candidate = linkedResult || (!match && waitingResult) || null;
  const presentation = openedResult ?? (snapshot && owner && candidate
    ? { match: candidate, rating: rankedResultRating(snapshot, owner, !!testSnapshot, candidate.id) }
    : null);
  const result = presentation?.match;
  const { markSeen, unreadMatchId } = ranked;
  const shownResultId = openedResult?.match.id;
  const shownResultIsUnread = !!shownResultId && ranked.unreadResultIds.includes(shownResultId);
  const matchOpen = !!match;
  useEffect(() => {
    if (!focused || !matchOpen || testSnapshot || result || !unreadMatchId || match?.id !== unreadMatchId) return;
    const acknowledge = () => { if (AppState.currentState === 'active') markSeen('match', unreadMatchId); };
    acknowledge();
    const foreground = AppState.addEventListener('change', acknowledge);
    return () => foreground.remove();
  }, [focused, matchOpen, testSnapshot, result, match?.id, unreadMatchId, markSeen]);
  useEffect(() => {
    if (!focused || testSnapshot || !shownResultId || !shownResultIsUnread || result?.id !== shownResultId) return;
    const acknowledge = () => { if (AppState.currentState === 'active') markSeen('result', shownResultId); };
    acknowledge();
    const foreground = AppState.addEventListener('change', acknowledge);
    return () => foreground.remove();
  }, [focused, testSnapshot, result?.id, shownResultId, shownResultIsUnread, markSeen]);
  const showResult = () => { if (!openedResult) setOpenedResult(presentation); };
  useDeveloperShortcut(openTools, !!snapshot && !journey && !dialog && !selected && !result);
  const exitResult = async () => {
    if (!result || !owner) return false;
    if (testSnapshot) { setTestResultDismissed(true); setOpenedResult(null); return true; }
    const saved = await update(s => {
      if (s.competitive?.account !== owner) return;
      s.competitive.dismissedResults = [...new Set([...(s.competitive.dismissedResults ?? []), `ranked:${result.id}`])];
    });
    if (saved) {
      if (requestedResult === result.id) {
        setClosedLink(result.id);
        router.setParams({ result: undefined });
      }
      setOpenedResult(null);
    }
    return saved;
  };
  const disabled = ranked.busy || processing || account.offline || !account.ready;
  const objectiveState = state && testSnapshot?.match ? rankedTestState(state, testSnapshot.match, testCompletions) : state;
  const objectives = objectiveState && match ? rankedObjectives(objectiveState, match, Math.max(now, objectiveState.lastSeen)) : [];
  const selectedObjective = objectives.find(row => row.key === selected);
  const lobby = !!match && now < match.startsAt;
  const canUpload = match?.status === 'active' && !me?.left && !lobby && now < match.endsAt;
  const slot = match ? Math.max(0, ...match.evidence.filter(item => item.user === owner).map(item => item.slot)) + 1 : 1;
  const act = async (path: string, body: Record<string, unknown> = {}) => {
    if (!testSnapshot) return ranked.act(path, body);
    if (path === '/ranked/submit' && owner && typeof body.photo === 'string') {
      try {
        const completion = objectiveState?.completions.find(c => c.id === body.completion);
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
      if (ownerRef.current === expected) setDraft({ match: match.id, slot, completion: selectedObjective?.completion?.id, item: selectedObjective?.item.id, date: selectedObjective?.date, caption: selectedObjective?.item.title ?? 'Completed objective', photo });
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open this photo. Try again.'); }
    finally { setProcessing(false); }
  };
  const uploadEvidence = async () => {
    if (!draft || !match || !canUpload || disabled) return;
    if (uploadLock.current) return;
    uploadLock.current = true; setProcessing(true); setNotice('');
    try {
      let completion = draft.completion;
      if (!completion && draft.item && draft.date) {
        let saved: Completion | undefined;
        if (testSnapshot && objectiveState) {
          const local = structuredClone(objectiveState);
          saved = complete(local, draft.item, now, draft.date) ?? done(local, local.items.find(item => item.id === draft.item)!, draft.date);
          if (saved) {
            const next = rankedTestUpload(testSnapshot, owner!, saved, draft.caption, now);
            const evidence = next.match!.evidence.find(e => e.completion === saved!.id)!;
            setTestPhotos(current => ({ ...current, [evidence.id]: draft.photo }));
            setTestCompletions(current => [...current, saved!]);
            setTestSnapshot(next); setDraft(null); setSelected(null);
          }
          return;
        }
        if (!await saveObjective((s, at) => {
          if (at < match.startsAt || at >= match.endsAt) throw Error('This round no longer accepts photos.');
          const item = s.items.find(item => item.id === draft.item);
          if (!item) throw Error('Objective no longer exists.');
          saved = complete(s, item.id, at, draft.date) ?? done(s, item, draft.date!);
        })) { setNotice('Could not complete this objective. Try again.'); return; }
        completion = saved?.id;
      }
      if (!testSnapshot && !await account.refresh()) { setNotice('Objective completed. Evidence is still waiting to upload. Retry when progress has synced.'); return; }
      if (await act('/ranked/submit', { ...draft, completion, requestId: `photo:${draft.match}:${owner}:${completion ?? draft.slot}` })) { setDraft(null); setSelected(null); }
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Upload failed. Try again.'); }
    finally { uploadLock.current = false; setProcessing(false); }
  };
  const emblem = <CompetitionEmblem name="Competitive" onShortcut={snapshot ? openTools : undefined} />;
  if (!snapshot) return <CompetitionTab title="Compete" switcher={switcher} back={back} compact emblem={emblem} summary={ranked.error || 'Loading ranked playâ€¦'}>
    {ranked.error ? <Button onPress={() => { void ranked.refresh(); }}>Retry</Button> : <ActivityIndicator accessibilityLabel="Loading competitive" color={colors.accent} />}
  </CompetitionTab>;
  const feed = [...(match?.evidence ?? [])].sort((a, b) => b.at - a.at || b.slot - a.slot);
  const deadline = match?.status === 'review' ? match.reviewEndsAt : match?.endsAt;
  const hoursLeft = Math.max(0, Math.ceil(((deadline ?? now) - now) / 3600000));
  const summary = testSnapshot ? 'Test mode' : snapshot.queue ? 'Weâ€™ll notify you when opponents are found.' : 'Three players per ranked match';
  return <>
    {!match && <CompetitionTab title="Compete" switcher={switcher} back={back} compact summary={summary}
      emblem={<LeagueOverview rating={snapshot.rating} onShortcut={openTools} onPress={() => setJourney(true)} />}>
      {ranked.error ? <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text numberOfLines={2} style={[styles.small, { flex: 1 }]}>{ranked.error}</Text>
        <Button quiet onPress={() => { void ranked.refresh(); }}>Refresh</Button>
      </View> : null}
      <Button disabled={disabled || !!testSnapshot} primary={!snapshot.queue} style={{ alignSelf: 'center' }} onPress={() => {
        if (!snapshot.queue) void ranked.enableNotifications();
        void act(snapshot.queue ? '/ranked/cancel' : '/ranked/queue');
      }}>{snapshot.queue ? 'Cancel search' : 'Find opponents'}</Button>
    </CompetitionTab>}
    {match && <Screen title="Compete" back={back}>
      {switcher}
      {waitingResult && <Button quiet onPress={() => router.setParams({ result: waitingResult.id })}>Results ready</Button>}
      <View style={{ gap: 8, paddingTop: 8 }}>
        <Text accessibilityRole="header" style={styles.heading}>{testSnapshot ? 'Ranked test match' : practice ? 'Ranked practice match' : 'Ranked match'}</Text>
        {lobby ? <View style={{ gap: 4 }}>
          <Text style={styles.small}>Round starts in</Text>
          <Text accessibilityLabel={`${Math.ceil((match.startsAt - now) / 1000)} seconds until round starts`} style={[styles.heading, { color: colors.accent, fontSize: 38, marginTop: 0, fontVariant: ['tabular-nums'] }]}>{countdown(match.startsAt - now)}</Text>
          <Text style={styles.small}>Starting {stamp(match.startsAt)}</Text>
        </View> : <Text style={styles.small}>{match.status === 'review' ? 'Flagging ends' : 'Round ends'} {stamp(deadline ?? match.endsAt)} · {hoursLeft} {hoursLeft === 1 ? 'hour' : 'hours'} left</Text>}
        {practice && <Text style={styles.small}>Includes simulated opponents. Your Elo stays the same.</Text>}
      </View>
      {!selected && (ranked.busy || processing) && <ActivityIndicator accessibilityLabel={processing ? 'Preparing photo' : 'Saving competitive action'} color={colors.accent} />}
      {notice && !selected ? <Text accessibilityLiveRegion="polite" style={styles.small}>{notice}</Text> : null}
      {ranked.error && !selected ? <View accessibilityRole="alert" style={{ gap: 8 }}><Copy>{ranked.error}</Copy><Button quiet onPress={() => { void ranked.refresh(); }}>Refresh</Button></View> : null}
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={styles.subheading}>{lobby ? 'Players' : 'Leaderboard'}</Text>
        <View>{match.players.map((player, index) => {
          const isYou = player.id === owner;
          return <View key={player.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider }}>
            <Text style={[styles.buttonText, { minWidth: 28, color: isYou ? colors.accent : colors.secondary, fontVariant: ['tabular-nums'] }]}>{lobby ? index + 1 : player.rank ?? 1 + match.players.filter(other => other.score > player.score).length}.</Text>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={styles.buttonText}>{player.name}{isYou && player.name !== 'You' ? ' · You' : ''}{player.left ? ' · Left' : ''}</Text>
              <LeagueBadge rating={player.rating} />
            </View>
            {!lobby && <Text style={[styles.subheading, { color: isYou ? colors.accent : colors.text, fontVariant: ['tabular-nums'] }]}>+{player.score}%</Text>}
          </View>;
        })}</View>
        {!lobby && <CompetitiveChart community={rankedCommunity(match, now)} zone={Intl.DateTimeFormat().resolvedOptions().timeZone} localUserId={owner} growthOnly />}
      </View>
      {!lobby && <>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Your objectives</Text>
        <Copy small>{practice
          ? realOpponent
            ? 'Photos earn practice progress. The other real player can see your photo and objective name. Uploading also completes an unchecked objective.'
            : 'Photos earn practice progress. Uploading also completes an unchecked objective.'
          : 'Photos earn competition progress and share the objective name with both opponents. Uploading also completes an unchecked objective.'}</Copy>
        {!objectives.length && <Copy small>Add a habit or task in Plan to see objectives here.</Copy>}
        {objectives.map(({ key, date, item, completion, blocked }) => {
          const evidence = completion && match.evidence.find(e => e.user === owner && e.completion === completion.id);
          const version = versionAt(item.versions, date);
          const ink = readableColor(colors.accent, colors.surface), active = !!completion;
          const status = blocked ?? (evidence ? evidence.status === 'rejected' ? 'Flagged Â· Credit removed' : 'Counts in competition' : completion ? 'Completed Â· Photo needed' : 'Not completed');
          return <View key={key} style={[styles.tile, { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
            <View style={{ opacity: active ? 1 : .4 }}><CategoryIcon categoryId={version?.category} /></View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={[styles.buttonText, { color: active ? colors.text : colors.secondary }]}>{item.title}</Text>
              <Text style={styles.small}>{(version?.kind ?? item.kind) === 'habit' ? 'Habit' : (version?.kind ?? item.kind) === 'quit' ? 'Quit milestone' : 'Task'}</Text>
              <Text style={[styles.small, { color: evidence?.status === 'accepted' ? ink : colors.secondary }]}>{status}</Text>
            </View>
            <Text style={[styles.buttonText, { color: active ? ink : colors.secondary }]}>+{completion?.reward ?? version?.reward ?? 5}%</Text>
            {evidence ? <EvidenceImage key={evidence.id} evidence={evidence} preview={testPhotos[evidence.id]} thumbnail /> : <Pressable accessibilityRole="button" accessibilityLabel={`Photo options for ${item.title}, ${status}`} accessibilityState={{ disabled: disabled || !canUpload || !!blocked, expanded: selected === key }} disabled={disabled || !canUpload || !!blocked} onPress={() => { setSelected(key); setDraft(null); setNotice(''); }} style={[styles.control, { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: canUpload && !blocked ? 1 : .4 }]}><Icon name="Camera" color={active ? ink : colors.secondary} /></Pressable>}
          </View>;
        })}
        {focused && selected && canUpload && <EvidenceComposer title={selectedObjective?.item.title ?? 'Photo evidence'} photo={draft?.match === match.id ? draft.photo : undefined} busy={processing || ranked.busy} disabled={disabled} error={notice || ranked.error} code={match.challenge !== 'habits' ? `${me?.code}-${slot}` : undefined} onClose={() => { setSelected(null); setDraft(null); setNotice(''); }} onCapture={camera => { void capture(camera); }} onReplace={() => setDraft(null)} onUpload={() => { void uploadEvidence(); }} />}
      </View>
      <View style={{ gap: 20 }}>
        <Text accessibilityRole="header" style={styles.subheading}>Match feed</Text>
        {!feed.length && <View style={{ backgroundColor: colors.surface, borderRadius: 20, alignItems: 'center', padding: 24, gap: 8 }}>
          <Icon name="Camera" color={colors.accent} size={26} />
          <Text style={styles.buttonText}>No evidence yet</Text>
          <Text style={[styles.small, { textAlign: 'center' }]}>Photos from completed objectives will appear here.</Text>
        </View>}
        {feed.slice(0, feedCount).map(evidence => <EvidencePost key={evidence.id} evidence={evidence} preview={testPhotos[evidence.id]} match={match} owner={owner} disabled={disabled || !!me?.left || now >= match.reviewEndsAt} onFlag={() => { void act('/ranked/vote', { evidence: evidence.id, valid: !!evidence.flagged }); }} />)}
        {feed.length > feedCount && <Button quiet onPress={() => setFeedCount(count => count + 10)}>Load more</Button>}
      </View>
      </>}
    </Screen>}
    {dialog === 'tools' && !result && <CompetitionDialog title="Ranked test tools" onClose={() => setDialog(null)}>
      <RankedDevTools testing={!!testSnapshot} match={testSnapshot?.match ?? null} disabled={disabled} lobby={!!testSnapshot?.match && now < testSnapshot.match.startsAt} onCreateLobby={() => { if (owner) { setTestResultDismissed(false); setTestPhotos({}); setTestCompletions([]); setDraft(null); setSelected(null); setNotice(''); setTestSnapshot(rankedTestMatch(owner, snapshot.rating, rankedStart(now))); } }} onStart={() => setTestSnapshot(current => current ? rankedTestStart(current, now) : current)} onCreate={() => { if (owner) { setTestResultDismissed(false); setTestPhotos({}); setTestCompletions([]); setDraft(null); setSelected(null); setTestSnapshot(rankedTestMatch(owner, snapshot.rating, now)); } }} onProgress={user => setTestSnapshot(current => current ? rankedTestProgress(current, user, now) : current)} onFinish={() => { setTestSnapshot(current => current ? rankedTestFinish(current) : current); setTestPhotos({}); setTestCompletions([]); }} onReset={() => { setTestSnapshot(null); setTestPhotos({}); setTestCompletions([]); setDraft(null); setSelected(null); setNotice(''); }} />
    </CompetitionDialog>}
    {focused && presentation && result && owner && <Modal key={result.id} visible presentationStyle="fullScreen" animationType="none" onShow={showResult} onRequestClose={() => { void exitResult(); }}>
      <CompetitionCutscene community={rankedCommunity(result, result.reviewEndsAt)} userId={owner} effects={[]} rating={presentation.rating} eloChanges={Object.fromEntries(result.players.map(player => [player.id, player.change ?? 0]))} onFinish={exitResult}>
        <CompetitiveChart community={rankedCommunity(result, result.reviewEndsAt)} zone={Intl.DateTimeFormat().resolvedOptions().timeZone} localUserId={owner} growthOnly />
      </CompetitionCutscene>
    </Modal>}
    {journey && <LeagueJourney rating={snapshot.rating} onClose={() => setJourney(false)}>
      {snapshot.history.length > 0 && <View style={{ gap: 14 }}><Divider tight /><Text style={styles.subheading}>Recent matches</Text>{snapshot.history.map(result => {
        const player = result.players.find(p => p.id === owner);
        const practiceResult = result.players.some(entry => isSimulatedOpponent(entry.id));
        return <View key={result.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.divider }}><View style={{ flex: 1, gap: 6 }}><Text style={styles.buttonText}>{practiceResult ? 'Practice match' : CHALLENGES.find(c => c.id === result.challenge)?.name ?? 'Competitive'}</Text><Text style={styles.small}>{result.status === 'cancelled' ? 'Cancelled' : `Place ${player?.rank} Â· +${player?.score ?? 0}%`}</Text></View>{!practiceResult && <Text style={styles.buttonText}>{(player?.change ?? 0) > 0 ? '+' : ''}{player?.change ?? 0} Elo</Text>}</View>;
      })}</View>}
    </LeagueJourney>}
  </>;
}


function EvidenceComposer({ title, photo, busy, disabled, error, code, onClose, onCapture, onReplace, onUpload }: { title: string; photo?: string; busy: boolean; disabled: boolean; error: string; code?: string; onClose: () => void; onCapture: (camera: boolean) => void; onReplace: () => void; onUpload: () => void }) {
  const { colors, styles } = useTheme(), reduced = useReducedMotion();
  return <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={() => { if (!busy) onClose(); }}>
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000088' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss photo evidence" disabled={busy} onPress={onClose} style={{ position: 'absolute', inset: 0 }} />
      <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal style={{ width: '100%', maxWidth: 624, maxHeight: '85%', alignSelf: 'center', backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }}>
        <ScrollView bounces={false} contentContainerStyle={{ padding: 20, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text accessibilityRole="header" style={[styles.subheading, { flex: 1 }]}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close photo evidence" disabled={busy} onPress={onClose} style={[styles.control, { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: busy ? .4 : 1 }]}><Icon name="Close" color={colors.secondary} /></Pressable>
          </View>
          {code && <Copy small>Include photo code {code}.</Copy>}
          {photo ? <>
            <Pressable accessibilityRole="button" accessibilityLabel="Change evidence photo" accessibilityHint="Choose a different photo or take a new one" disabled={busy} onPress={onReplace} style={[styles.control, { gap: 8, overflow: 'hidden' }]}>
              <Image accessibilityLabel="Your evidence preview" source={{ uri: photo }} resizeMode="contain" style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: colors.background }} />
              <Text style={[styles.small, { textAlign: 'center' }]}>Tap photo to change</Text>
            </Pressable>
            <Button disabled={disabled} primary onPress={onUpload}>{busy ? 'Uploadingâ€¦' : 'Upload evidence'}</Button>
          </> : <View style={{ flexDirection: 'row', gap: 12 }}>
            {[{ camera: true, name: 'Camera', label: 'Take photo' }, { camera: false, name: 'Image', label: 'Photo library' }].map(option => <Pressable key={option.name} accessibilityRole="button" accessibilityLabel={option.label} disabled={disabled} onPress={() => onCapture(option.camera)} style={({ pressed }) => [styles.control, { flex: 1, minHeight: 100, borderRadius: 16, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', gap: 10, opacity: disabled ? .4 : pressed ? .65 : 1 }]}><Icon name={option.name} color={colors.accent} size={26} /><Text style={styles.buttonText}>{option.label}</Text></Pressable>)}
          </View>}
          {busy && <ActivityIndicator accessibilityLabel={photo ? 'Uploading evidence' : 'Preparing photo'} color={colors.accent} />}
          {error ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.small}>{error}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}

function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => new Intl.NumberFormat(undefined, { minimumIntegerDigits: 2, useGrouping: false }).format(value)).join(':');
}

function stamp(at: number, date = true) { return new Date(at).toLocaleString(undefined, { ...(date ? { month: 'short', day: 'numeric' } as const : {}), hour: 'numeric', minute: '2-digit' }); }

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
  const size = thumbnail ? { width: 48, height: 48, borderRadius: 10 } as const : { width: '100%' as const, aspectRatio: 4 / 3 };
  return preview || photo ? <Image accessibilityLabel={evidence.caption || 'Uploaded objective evidence'} source={{ uri: preview || photo }} resizeMode={thumbnail ? 'cover' : 'contain'} style={[size, { backgroundColor: colors.empty, opacity: evidence.status === 'rejected' ? .35 : 1 }]} /> : <View style={[size, { backgroundColor: colors.empty, alignItems: 'center', justifyContent: 'center', paddingHorizontal: thumbnail ? 0 : 16, gap: 8 }]}>{error ? thumbnail ? <Icon name="Camera" color={colors.secondary} /> : <><Text style={styles.small}>{error}</Text><Button quiet onPress={() => setRetry(value => value + 1)}>Retry photo</Button></> : <ActivityIndicator accessibilityLabel="Loading evidence photo" color={colors.accent} />}</View>;
}

function EvidencePost({ evidence, preview, match, owner, disabled, onFlag }: { evidence: RankedEvidence; preview?: string; match: RankedMatch; owner?: string; disabled: boolean; onFlag: () => void }) {
  const { colors, styles } = useTheme();
  const player = match.players.find(player => player.id === evidence.user);
  const rejected = evidence.status === 'rejected';
  const ownPost = evidence.user === owner;
  const canFlag = !disabled && !ownPost;
  const completed = stamp(evidence.completedAt ?? evidence.at), uploaded = stamp(evidence.at);
  return <View style={{ backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.divider, borderRadius: 20, overflow: 'hidden' }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: 16 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 140, gap: 5 }}>
        <Text accessibilityRole="header" style={styles.subheading}>{evidence.caption || 'Completed objective'}</Text>
        <Text style={styles.small}>{player?.name ?? 'Player'}{ownPost && player?.name !== 'You' ? ' · You' : ''}</Text>
      </View>
      <Text accessibilityLabel={rejected ? 'Credit removed' : `+${evidence.reward ?? 1}% competition progress`} style={[styles.buttonText, { color: rejected ? colors.danger : colors.accent, backgroundColor: rejected ? colors.dangerSurface : colors.selected, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }]}>
        {rejected ? 'Credit removed' : `+${evidence.reward ?? 1}%`}
      </Text>
    </View>
    <EvidenceImage evidence={evidence} preview={preview} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 140 }}>
        <Text style={styles.small}>{completed === uploaded ? `Completed and uploaded ${uploaded}` : `Completed ${completed}\nUploaded ${uploaded}`}</Text>
        {rejected && <Text style={[styles.small, { color: colors.danger }]}>Flagged by both opponents</Text>}
      </View>
      {(canFlag || evidence.flags > 0) && <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${canFlag ? evidence.flagged ? 'Remove flag, ' : 'Flag evidence, ' : ''}${evidence.flags} of 2 flags`}
        accessibilityState={{ disabled: !canFlag, selected: evidence.flagged }}
        disabled={!canFlag}
        onPress={onFlag}
        style={({ pressed }) => ({ minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: pressed ? .65 : 1 })}
      >
        <Icon name="Flag" color={evidence.flagged ? colors.danger : colors.secondary} size={17} />
        <Text style={[styles.small, { color: evidence.flagged ? colors.danger : colors.secondary }]}>{evidence.flags}/2</Text>
      </Pressable>}
    </View>
  </View>;
}
