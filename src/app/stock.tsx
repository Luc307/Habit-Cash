import { Screen } from '../components/ui';
import { Chart } from '../components/charts';
import { StockMilestones } from '../components/stock-milestones';
import { useStore } from '../data/store';
import { earnedGoals, GOALS } from '../domain/goals';
import { activeRun, chartPoints, replay } from '../domain/model';

export default function Stock() {
  const { state, now } = useStore();
  if (!state) return <Screen title="Stock milestones" back />;
  const run = activeRun(state) ?? state.runs.at(-1);
  const results = replay(state, now);
  return <Screen title="Stock milestones" back>
    {run && <Chart key={run.id} points={chartPoints(state, run, now, Infinity)} zone={run.zone} goals={GOALS} goalLabels={false} zoomable />}
    <StockMilestones earned={earnedGoals(state, now, results)} value={run ? results[run.id].value : 0} title={state.title} />
  </Screen>;
}
