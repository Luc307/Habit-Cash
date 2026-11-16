import { boundaryFor, dateAt, done, dueAt, planFor, taskExpired, versionAt, type State } from './model';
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
