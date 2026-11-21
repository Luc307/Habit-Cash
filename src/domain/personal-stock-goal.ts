import { addDays, versionAt, weekday, type Completion, type State } from './model';

export const PERSONAL_GOAL_MAX_LENGTH = 80;

export type PersonalGoal = { title: string; habits: string[] };
export type StockGain = { title: string; gain: number };

export function personalGoalHabits(items: State['items']) {
  return items.filter(item => item.kind === 'habit' && !item.deleted && !item.versions.at(-1)?.archived);
}

export function savePersonalGoal(state: State, name: string, habits: string[]) {
  const title = name.trim();
  if (!title) {
    delete state.personalGoal;
    return;
  }
  if (title.length > PERSONAL_GOAL_MAX_LENGTH) throw Error('Personal goal is too long.');
  const selected = new Set(habits);
  state.personalGoal = { title, habits: personalGoalHabits(state.items).filter(item => selected.has(item.id)).map(item => item.id) };
}

export function latestStockGain(state: State, run: string, gains: Record<string, number>): StockGain | undefined {
  let latest: Completion | undefined;
  for (const completion of state.completions) {
    if (completion.run !== run || completion.undone !== null || !((gains[completion.id] ?? 0) > 0)) continue;
    if (!latest || (completion.recordedAt ?? completion.at) >= (latest.recordedAt ?? latest.at)) latest = completion;
  }
  if (!latest) return;
  const title = state.items.find(item => item.id === latest.item)?.title;
  return title ? { title, gain: gains[latest.id] } : undefined;
}

export function goalCheckInsThisWeek(state: State, today: string) {
  const linked = new Map(state.items.filter(item => state.personalGoal?.habits.includes(item.id)).map(item => [item.id, item]));
  if (!linked.size) return 0;
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  return state.completions.filter(completion => {
    if (completion.undone !== null || completion.date < monday || completion.date > today) return false;
    const habit = linked.get(completion.item);
    return habit && (completion.kind ?? versionAt(habit.versions, completion.date)?.kind ?? habit.kind) === 'habit';
  }).length;
}
