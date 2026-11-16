import { useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Button, Copy, Heading, Screen, useTheme } from '../components/ui';
import { ShareControls } from '../components/share-controls';
import { shareSvg } from '../components/share-card';
import { useStore } from '../data/store';
import { earnedGoals, GOALS } from '../domain/goals';
import { chartPoints } from '../domain/model';
import { shareImage } from '../data/files';
export default function Share() {
  const { colors } = useTheme();
  const { run: sourceRun } = useLocalSearchParams<{ run?: string }>();
  const [selectedRun, setSelectedRun] = useState(sourceRun);
  const { state, now, act } = useStore(); const view = useRef<View>(null); const [error, setError] = useState(''), [saving, setSaving] = useState(false);
  if (!state) return <Screen back title="Share" />;
  const p = state.preferences, run = state.runs.find(r => r.id === (selectedRun ?? p.run)) ?? state.runs.at(-1);
  const goal = GOALS[earnedGoals(state, now).length]?.value;
  const svg = run ? shareSvg(chartPoints(state, run, now, p.days), p.zero, run.zone, colors, goal) : '';
  return <Screen back title="Share"><Copy>Only the stock chart and date range leave this device. No habit titles.</Copy>
    {state.runs.length > 1 && <><Heading>Choose run</Heading>{[...state.runs].reverse().map((r, i) => <Button key={r.id} selected={r.id === run?.id} onPress={() => { setSelectedRun(r.id); void act(s => { s.preferences.run = r.id; }); }}>{r.ended === null ? 'Active run' : `Past run ${state.runs.length - i}`} · {new Date(r.start).toLocaleDateString()}</Button>)}</>}
    <ShareControls />
    {run ? <><View ref={view} collapsable={false} style={{ width: '100%', aspectRatio: 560 / 450 }}><SvgXml xml={svg} width="100%" height="100%" /></View><Copy small>Preview and export use identical data and scale.</Copy>{error ? <Copy>{error}</Copy> : null}<Button disabled={saving} onPress={async () => { setSaving(true); try { await shareImage(svg, view); setError(''); } catch (e) { setError(String(e)); } finally { setSaving(false); } }}>{saving ? 'Preparing image…' : Platform.OS === 'web' ? 'Download PNG' : 'Share image'}</Button></> : <Copy>Start a run to create your first chart.</Copy>}
  </Screen>;
}
