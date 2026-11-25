import { addDays, boundaryFor, dateAt, versionAt, weekday, type State } from './model';

export function tickWeeklyProgress(state: State, today: string) {
  const start = addDays(today, -7);
  const plans = new Map(state.plans.filter(plan => plan.date >= start && plan.date < today && plan.zone === state.zone)
    .map(plan => [plan.date, plan]));
  const missing = Array.from({ length: 7 }, (_, offset) => addDays(start, offset)).filter(date => !plans.has(date));
  const completed = new Set(state.completions.filter(check => !check.undone && !check.quitOutcome
    && (!check.kind || check.kind === 'habit') && check.date >= start && check.date < today)
    .map(check => check.item + ':' + check.date));
  return state.items.flatMap(item => {
    const current = versionAt(item.versions, today);
    if (item.deleted || !current || current.archived || (current.kind ?? item.kind) !== 'habit') return [];
    const created = dateAt(item.created, state.zone, boundaryFor(state));
    if (missing.some(date => {
      const version = versionAt(item.versions, date);
      return date >= created && version && !version.archived && (version.kind ?? item.kind) === 'habit' && version.days.includes(weekday(date));
    })) return [];
    const dates = [...plans.values()]
      .filter(plan => plan.date >= created && plan.entries.some(entry => entry.item === item.id)
        && (versionAt(item.versions, plan.date)?.kind ?? item.kind) === 'habit')
      .map(plan => plan.date).sort();
    if (dates.length < 2) return [];
    return [{ item, dates, completed: dates.filter(date => completed.has(item.id + ':' + date)).length }];
  }).sort((a, b) => b.dates.length - a.dates.length)[0];
}
