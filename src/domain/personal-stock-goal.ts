import { addDays, id, versionAt, weekday, type Completion, type State } from './model';

export const PERSONAL_GOAL_MAX_LENGTH = 80;
export const GOAL_NOTES_MAX_LENGTH = 4000;
export const GOAL_UNIT_MAX_LENGTH = 24;

export type EuroProgress = { target: number; current: number };
export type LegacyPersonalGoal = { title: string; habits: string[]; euro?: EuroProgress };
export type GoalProgress = EuroProgress & { unit: string };
export type PersonalGoal = { id: string; title: string; habits: string[]; progress?: GoalProgress; notes?: string | null };
export type StockGain = { title: string; gain: number };

const maxAmount = 1_000_000_000;
export function parseGoalAmount(input: string) {
  const amount = input.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount)) return null;
  const scaled = Math.round(Number(amount.replace(',', '.')) * 100);
  return scaled <= maxAmount ? scaled : null;
}

export function validEuroProgress(value: unknown): value is EuroProgress {
  if (!value || typeof value !== 'object') return false;
  const { target, current } = value as EuroProgress;
  return Number.isInteger(target) && target > 0 && target <= maxAmount
    && Number.isInteger(current) && current >= 0 && current <= maxAmount;
}

export function personalGoalHabits(items: State['items']) {
  return items.filter(item => item.kind !== 'task' && !item.deleted);
}

export function validGoalProgress(value: unknown): value is GoalProgress {
  if (!validEuroProgress(value)) return false;
  const { unit } = value as GoalProgress;
  return typeof unit === 'string' && unit.length <= GOAL_UNIT_MAX_LENGTH;
}

export function personalGoals(state: State): PersonalGoal[] {
  if (state.personalGoals) return state.personalGoals;
  const legacy = state.personalGoal;
  if (!legacy) return [];
  return [{
    id: 'legacy-goal', title: legacy.title, habits: legacy.habits,
    ...(legacy.euro && { progress: { ...legacy.euro, unit: '€' } }),
  }];
}

export function primaryPersonalGoal(state: State, goals = personalGoals(state)): PersonalGoal | undefined {
  return goals.find(goal => goal.id === state.primaryPersonalGoalId) ?? goals[0];
}

export function setPrimaryPersonalGoal(state: State, goalId: string) {
  const goals = personalGoals(state);
  if (!goals.some(goal => goal.id === goalId)) throw Error('This goal no longer exists.');
  writeGoals(state, goals);
  state.primaryPersonalGoalId = goalId;
}

function sameProgress(left?: GoalProgress, right?: GoalProgress) {
  return left?.target === right?.target && left?.current === right?.current && left?.unit === right?.unit;
}

function writeGoals(state: State, goals: PersonalGoal[]) {
  state.personalGoals = goals;
  delete state.personalGoal;
}

export function savePersonalGoal(state: State, name: string, habits: string[], progress?: GoalProgress, identity?: { id: string; create?: boolean; expected?: PersonalGoal }) {
  const title = name.trim();
  if (!title || title.length > PERSONAL_GOAL_MAX_LENGTH) throw Error('Enter a goal name up to 80 characters.');
  if (progress !== undefined && !validGoalProgress(progress)) throw Error('Enter a valid target, amount and unit.');
  const goals = personalGoals(state);
  const previous = goals.find(goal => goal.id === identity?.id);
  if (identity?.create && previous) return previous;
  if (identity && !identity.create && !previous) throw Error('This goal no longer exists.');
  const expected = identity?.expected;
  if (expected && previous && (previous.title !== expected.title
    || JSON.stringify(previous.habits) !== JSON.stringify(expected.habits)
    || !sameProgress(previous.progress, expected.progress))) throw Error('This goal changed. Reopen it to load the latest details.');
  const allowed = new Set([...personalGoalHabits(state.items).map(habit => habit.id), ...(previous?.habits ?? [])]);
  const goal: PersonalGoal = {
    id: identity?.id ?? id(),
    title,
    habits: [...new Set(habits)].filter(habit => allowed.has(habit)),
    ...(progress && { progress: { ...progress, unit: progress.unit.trim() } }),
    ...(previous?.notes !== undefined && { notes: previous.notes }),
  };
  writeGoals(state, previous ? goals.map(item => item.id === goal.id ? goal : item) : [goal, ...goals]);
  return goal;
}

export function deletePersonalGoal(state: State, goalId: string) {
  writeGoals(state, personalGoals(state).filter(goal => goal.id !== goalId));
  if (state.primaryPersonalGoalId === goalId) delete state.primaryPersonalGoalId;
}

export function updatePersonalGoalAmount(state: State, goalId: string, current: number, expected?: GoalProgress) {
  const goals = personalGoals(state);
  const goal = goals.find(item => item.id === goalId);
  if (!goal?.progress) throw Error('This goal no longer has a target.');
  if (expected && !sameProgress(goal.progress, expected)) throw Error('This target changed. Reopen the amount editor to load the latest value.');
  const progress = { ...goal.progress, current };
  if (!validGoalProgress(progress)) throw Error('Enter a valid amount.');
  writeGoals(state, goals.map(item => item.id === goalId ? { ...item, progress } : item));
}

export function updatePersonalGoalNotes(state: State, goalId: string, text: string, original: string) {
  const goals = personalGoals(state);
  const goal = goals.find(item => item.id === goalId);
  if (!goal) throw Error('This goal no longer exists.');
  const notes = text.trim() || null;
  if (notes === (goal.notes ?? null)) return;
  if ((goal.notes ?? '') !== original) throw Error('These notes changed. Reopen the notes editor to load the latest version.');
  if (notes && notes.length > GOAL_NOTES_MAX_LENGTH) throw Error(`Keep goal notes within ${GOAL_NOTES_MAX_LENGTH} characters.`);
  writeGoals(state, goals.map(item => item.id === goalId ? { ...item, notes } : item));
}

export function latestStockGain(state: State, run: string, gains: Record<string, number>, items?: readonly string[]): StockGain | undefined {
  let latest: Completion | undefined;
  for (const completion of state.completions) {
    if (completion.run !== run || completion.undone !== null || !((gains[completion.id] ?? 0) > 0)) continue;
    if (items && !items.includes(completion.item)) continue;
    if (!latest || (completion.recordedAt ?? completion.at) >= (latest.recordedAt ?? latest.at)) latest = completion;
  }
  if (!latest) return;
  const title = state.items.find(item => item.id === latest.item)?.title;
  return title ? { title, gain: gains[latest.id] } : undefined;
}

export function personalGoalWeek(state: State, habits: readonly string[], today: string, run?: string, gains?: Record<string, number>) {
  const days = Array<number>(7).fill(0);
  const byHabit = new Map<string, { checkIns: number; stockGain: number }>();
  const selected = new Set(habits);
  const linked = new Map(state.items.filter(item => selected.has(item.id)).map(item => [item.id, item]));
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  let checkIns = 0;
  let stockGain = 0;
  for (const completion of state.completions) {
    if (completion.undone !== null || completion.date < monday || completion.date > today) continue;
    const habit = linked.get(completion.item);
    if (!habit) continue;
    const kind = completion.kind ?? versionAt(habit.versions, completion.date)?.kind ?? habit.kind;
    if (kind !== 'habit' && !(kind === 'quit' && completion.quitOutcome === 'milestone')) continue;
    days[(weekday(completion.date) + 6) % 7]++;
    const gain = completion.run === run ? Math.max(0, gains?.[completion.id] ?? 0) : 0;
    const totals = byHabit.get(habit.id);
    byHabit.set(habit.id, { checkIns: (totals?.checkIns ?? 0) + 1, stockGain: (totals?.stockGain ?? 0) + gain });
    checkIns++;
    stockGain += gain;
  }
  return { days, byHabit, checkIns, stockGain };
}
