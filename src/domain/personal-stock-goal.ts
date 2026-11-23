import { addDays, versionAt, weekday, type Completion, type State } from './model';

export const PERSONAL_GOAL_MAX_LENGTH = 80;

export type EuroProgress = { target: number; current: number };
export type PersonalGoal = { title: string; habits: string[]; euro?: EuroProgress };
export type StockGain = { title: string; gain: number };

const maxCents = 1_000_000_000;
export function parseEuroAmount(input: string) {
  const amount = input.trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount)) return null;
  const cents = Math.round(Number(amount.replace(',', '.')) * 100);
  return cents <= maxCents ? cents : null;
}

export function validEuroProgress(value: unknown): value is EuroProgress {
  if (!value || typeof value !== 'object') return false;
  const { target, current } = value as EuroProgress;
  return Number.isInteger(target) && target > 0 && target <= maxCents
    && Number.isInteger(current) && current >= 0 && current <= maxCents;
}

export function personalGoalHabits(items: State['items']) {
  return items.filter(item => item.kind === 'habit' && !item.deleted && !item.versions.at(-1)?.archived);
}

export function savePersonalGoal(state: State, name: string, habits: string[], euro?: EuroProgress) {
  const title = name.trim();
  if (!title) {
    delete state.personalGoal;
    return;
  }
  if (title.length > PERSONAL_GOAL_MAX_LENGTH) throw Error('Personal goal is too long.');
  if (euro !== undefined && !validEuroProgress(euro)) throw Error('Enter a valid euro target and amount.');
  const selected = new Set(habits);
  state.personalGoal = {
    title,
    habits: personalGoalHabits(state.items).filter(item => selected.has(item.id)).map(item => item.id),
    ...(euro && { euro: { ...euro } }),
  };
}

export function updatePersonalGoalAmount(state: State, current: number) {
  const goal = state.personalGoal;
  if (!goal?.euro) throw Error('This goal no longer has a euro target.');
  const euro = { ...goal.euro, current };
  if (!validEuroProgress(euro)) throw Error('Enter a valid euro amount.');
  state.personalGoal = { ...goal, euro };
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

export function personalGoalWeek(state: State, today: string, run?: string, gains?: Record<string, number>) {
  const days = Array<number>(7).fill(0);
  const byHabit = new Map<string, { checkIns: number; stockGain: number }>();
  const linked = new Map(state.items.filter(item => state.personalGoal?.habits.includes(item.id)).map(item => [item.id, item]));
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  let checkIns = 0;
  let stockGain = 0;
  for (const completion of state.completions) {
    if (completion.undone !== null || completion.date < monday || completion.date > today) continue;
    const habit = linked.get(completion.item);
    if (!habit || (completion.kind ?? versionAt(habit.versions, completion.date)?.kind ?? habit.kind) !== 'habit') continue;
    days[(weekday(completion.date) + 6) % 7]++;
    const gain = completion.run === run ? Math.max(0, gains?.[completion.id] ?? 0) : 0;
    const totals = byHabit.get(habit.id);
    byHabit.set(habit.id, { checkIns: (totals?.checkIns ?? 0) + 1, stockGain: (totals?.stockGain ?? 0) + gain });
    checkIns++;
    stockGain += gain;
  }
  return { days, byHabit, checkIns, stockGain };
}
