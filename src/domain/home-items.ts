import { addDays, boundaryFor, dateAt, done, dueAt, planFor, taskExpired, versionAt, type Item, type State } from './model';
import { sortActionItems } from './item-order';

export function homeItems(state: State, now: number, date = dateAt(now, state.zone, boundaryFor(state))) {
  const today = dateAt(now, state.zone, boundaryFor(state)), plan = planFor(state, date);
  return sortActionItems(state.items.filter(item => {
    if (item.deleted || taskExpired(state, item, now)) return false;
    const version = versionAt(item.versions, date), completion = done(state, item, date);
    if (!version) return false;
    if ((version.kind ?? item.kind) === 'quit') return !version.archived || completion?.date === date;
    if ((version.kind ?? item.kind) !== 'task') return plan.entries.some(e => e.item === item.id) || completion?.date === date;
    if (completion) return date === completion.date || date === today;
    const due = dueAt(item, date);
    return !version.archived && (due ? due <= date : date <= today);
  }), state, now, date);
}

export function homeDueBadge(state: State, item: Item, today: string): 'Due today' | 'Overdue' | null {
  const version = versionAt(item.versions, today);
  if (!version || version.archived || item.deleted || done(state, item, today)) return null;
  const kind = version.kind ?? item.kind;
  if (kind === 'habit' && planFor(state, today).entries.some(entry => entry.item === item.id)) return 'Due today';
  if (kind !== 'task') return null;
  const due = dueAt(item, today);
  if (!due || due > today) return null;
  return due === today ? 'Due today' : 'Overdue';
}

export function returningAfterMissedHabitDay(state: State, now: number) {
  const today = dateAt(now, state.zone, boundaryFor(state));
  if (!state.introDay || state.introDay >= today) return null;
  const yesterday = addDays(today, -1);
  const planned = new Set(planFor(state, yesterday).entries.map(entry => entry.item));
  const habits = state.items.filter(item => planned.has(item.id) && (versionAt(item.versions, yesterday)?.kind ?? item.kind) === 'habit');
  return habits.length > 0 && !habits.some(item => done(state, item, yesterday)) ? today : null;
}
