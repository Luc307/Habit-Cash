import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useStore } from '../data/store';
import { earnedGoals, GOALS } from '../domain/goals';
import { activeRun, chartPoints, replay } from '../domain/model';
import { Chart } from './charts';
import { ShareControls } from './share-controls';
import { StockMilestones } from './stock-milestones';
import { Heading, useTheme } from './ui';

export function StockChart({ showMilestones = false }: { showMilestones?: boolean }) {
  const { state, now } = useStore();
  const { colors } = useTheme();
  const [inspect, setInspect] = useState(true);
  const [preset, setPreset] = useState({ days: 7 as 1 | 7 | 30 | 90, zero: false, time: 0, scale: 0 });
  const [matches, setMatches] = useState({ time: true, scale: true });
  const updateMatches = useCallback((next: { time: boolean; scale: boolean }) =>
    setMatches(current => current.time === next.time && current.scale === next.scale ? current : next), []);
  if (!state) return null;

  const stockRun = activeRun(state) ?? state.runs.at(-1);
  const run = showMilestones ? stockRun : state.runs.find(item => item.id === state.preferences.run) ?? stockRun;
  const results = replay(state, now);
  const earned = earnedGoals(state, now, results);
  const nextGoal = GOALS.find(goal => !earned.includes(goal));

  return <View style={{ gap: 14 }}>
    {!showMilestones && <Heading>Stock chart</Heading>}
    <ShareControls inspect={inspect} onInspectChange={setInspect} days={preset.days} zero={preset.zero} timeMatches={matches.time} scaleMatches={matches.scale}
      onDaysChange={days => { setPreset(p => ({ ...p, days, time: p.time + 1 })); setMatches(m => ({ ...m, time: true })); }}
      onZeroChange={zero => { setPreset(p => ({ ...p, zero, scale: p.scale + 1 })); setMatches(m => ({ ...m, scale: true })); }} />
    {run && <Chart key={run.id} explorable resetTime={preset.time} resetScale={preset.scale}
      onViewportMatchChange={updateMatches} history={chartPoints(state, run, now, Infinity)} accent={colors.accent} points={chartPoints(state, run, now, preset.days)}
      zero={preset.zero} zone={run.zone} selectable={inspect} tickInspect nowLabel goals={nextGoal ? [nextGoal] : []} goalLabels={false} />}
    {showMilestones && <StockMilestones earned={earned} value={stockRun ? results[stockRun.id].value : 0} title={state.title} />}
  </View>;
}
