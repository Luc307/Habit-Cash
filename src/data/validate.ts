import { validProfilePicture } from '../domain/profile-picture';
import { CATEGORIES, AVAILABLE_CATEGORY_COLORS } from '../domain/categories';
import { AXES, boundaryFor, validPercent, dateAt, dayStart, addDays, validDate, versionAt, type State } from '../domain/model';
import { GOALS, stockGoalRuns } from '../domain/goals';
import { GOAL_NOTES_MAX_LENGTH, PERSONAL_GOAL_MAX_LENGTH, validEuroProgress, validGoalProgress, type LegacyPersonalGoal, type PersonalGoal } from '../domain/personal-stock-goal';

export function parseBackup(text: string): State {
  if (text.length > 20_000_000) throw Error('Backup exceeds 20 MB.');
  const s = JSON.parse(text);
  const fail = () => { throw Error('Invalid backup. Existing data has not changed.'); };
  const string = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 100;
  const time = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < Date.UTC(2101, 0, 1);
  const unique = (rows: { id: string }[]) => rows.every(r => string(r.id)) && new Set(rows.map(r => r.id)).size === rows.length;
  if (!s || s.schema !== 1 || !time(s.lastSeen) || typeof s.onboarded !== 'boolean' || !string(s.zone)) fail();
  try { new Intl.DateTimeFormat('en', { timeZone: s.zone }).format(); } catch { fail(); }
  for (const key of ['items', 'categories', 'plans', 'runs', 'completions']) if (!Array.isArray(s[key]) || s[key].length > 100000) fail();
  if (!s.categories.length) fail();
  for (const key of ['items', 'categories', 'runs', 'completions']) if (!unique(s[key])) fail();
  if (s.dayBoundaryFrom !== undefined && (!time(s.dayBoundaryFrom) || s.dayBoundaryFrom !== 0 && s.dayBoundaryFrom !== dayStart(dateAt(s.dayBoundaryFrom, s.zone, Infinity), s.zone, Infinity))) fail();
  if (s.midnightFrom !== undefined && (!time(s.midnightFrom) || s.midnightFrom !== 0 && s.midnightFrom !== dayStart(dateAt(s.midnightFrom, s.zone, Infinity), s.zone, Infinity))) fail();
  const boundaryFrom = boundaryFor(s);
  const startOf = (date: string) => dayStart(date, s.zone, boundaryFrom);
  // An upgrade preserves the stored final midnight endpoint before the 04:00 bridge.
  const validEnd = (date: string, end: number) => end === startOf(addDays(date, 1)) || end === s.dayBoundaryFrom && end === dayStart(addDays(date, 1), s.zone, Infinity);
  const versions = (rows: any[], check: (row: any) => boolean) => Array.isArray(rows) && rows.length > 0 && rows.every((v, i) => validDate(v.from) && (!i || rows[i - 1].from < v.from) && check(v));
  for (const c of s.categories) if (!string(c.name) || c.name.trim().length > 80 || !versions(c.versions, v => AXES.includes(v.axis))) fail();
  const categoryIds = new Set(s.categories.map((c: any) => c.id));
  for (const i of s.items) if (!['habit', 'task', 'quit'].includes(i.kind) || !string(i.title) || !i.title.trim() || i.title.length > 80 || !time(i.created) || (i.deleted !== undefined && typeof i.deleted !== 'boolean') || (i.due !== null && !validDate(i.due)) || !versions(i.versions, v => categoryIds.has(v.category) && !!versionAt(s.categories.find((c: any) => c.id === v.category).versions, v.from) && (v.due === undefined || v.due === null || validDate(v.due)) && (v.kind === undefined || ['habit', 'task', 'quit'].includes(v.kind)) && (v.reward === undefined || ((v.kind ?? i.kind) === 'quit' ? validPercent(v.reward) : [5, 12, 20].includes(v.reward))) && (v.penalty === undefined || validPercent(v.penalty)) && (v.quitDays === undefined || Number.isInteger(v.quitDays) && v.quitDays >= 1 && v.quitDays <= 365) && (v.quitFrom === undefined || validDate(v.quitFrom)) && (v.color === undefined || AVAILABLE_CATEGORY_COLORS.includes(v.color)) && typeof v.archived === 'boolean' && Array.isArray(v.days) && v.days.every((d: number) => Number.isInteger(d) && d >= 0 && d < 7) && ((v.kind ?? i.kind) === 'task' || v.days.length > 0))) fail();
  if (s.items.filter((i: any) => i.kind === 'habit' && !i.deleted && !i.versions.at(-1).archived).length > 10) fail();
  const itemIds = new Set(s.items.map((i: any) => i.id));
  const validGoal = (goal: any) => goal && string(goal.title) && !!goal.title.trim()
    && goal.title.length <= PERSONAL_GOAL_MAX_LENGTH && Array.isArray(goal.habits)
    && new Set(goal.habits).size === goal.habits.length && goal.habits.every((id: unknown) => itemIds.has(id));
  let personalGoals: PersonalGoal[] | undefined;
  if (s.personalGoals !== undefined) {
    const goals = s.personalGoals;
    if (!Array.isArray(goals) || goals.some(goal => !validGoal(goal) || !string(goal.id)
      || (goal.progress !== undefined && !validGoalProgress(goal.progress))
      || (goal.notes != null && (typeof goal.notes !== 'string' || goal.notes.length > GOAL_NOTES_MAX_LENGTH))) || !unique(goals)) fail();
    personalGoals = (goals as PersonalGoal[]).map(({ id, title, habits, progress, notes }) => ({
      id, title: title.trim(), habits,
      ...(progress && { progress: { target: progress.target, current: progress.current, unit: progress.unit.trim() } }),
      ...(notes !== undefined && { notes: notes?.trim() || null }),
    }));
  }
  let personalGoal: LegacyPersonalGoal | undefined;
  if (!personalGoals && s.personalGoal !== undefined) {
    const goal = s.personalGoal;
    if (!validGoal(goal) || goal.habits.length > 10 || (goal.euro !== undefined && !validEuroProgress(goal.euro))) fail();
    personalGoal = { title: goal.title.trim(), habits: goal.habits };
    if (validEuroProgress(goal.euro)) personalGoal.euro = { target: goal.euro.target, current: goal.euro.current };
  }
  let previousEnd = 0;
  for (const r of s.runs) {
    if (!time(r.start) || r.start > s.lastSeen || r.start < previousEnd || (r.ended !== null && (!time(r.ended) || r.ended < r.start || r.ended > s.lastSeen)) || r.zone !== s.zone || !r.rules || r.rules.initial !== 100 || !(r.rules.version === 1 && r.rules.hourly === .5 && r.rules.gain === 6 && r.rules.cap === 24 || [2, 3, 4].includes(r.rules.version) && r.rules.hourly === .01 && r.rules.gain === 5 && r.rules.cap === 0) || (r.upgradedAt !== undefined && (!time(r.upgradedAt) || r.upgradedAt < r.start || r.upgradedAt > s.lastSeen))) fail();
    if (r.daily !== undefined) {
      if (!time(r.daily.from) || r.daily.from < r.start || r.daily.from > s.lastSeen || !Array.isArray(r.daily.days) || r.daily.days.length > 100000) fail();
      if (r.daily.curveFrom !== undefined && (!time(r.daily.curveFrom) || r.daily.curveFrom < r.daily.from || r.daily.curveFrom !== r.daily.from && r.daily.curveFrom !== startOf(dateAt(r.daily.curveFrom, s.zone, boundaryFrom)) && r.daily.curveFrom !== s.dayBoundaryFrom)) fail();
      if (r.daily.movementFrom !== undefined && (!time(r.daily.movementFrom) || r.daily.movementFrom < r.daily.from || r.daily.movementFrom !== r.daily.from && r.daily.movementFrom !== startOf(dateAt(r.daily.movementFrom, s.zone, boundaryFrom)))) fail();
      if (r.daily.smoothFrom !== undefined && (!time(r.daily.smoothFrom) || r.daily.smoothFrom < r.daily.from || r.daily.smoothFrom > s.lastSeen)) fail();
      if (r.daily.excluded !== undefined && (!Array.isArray(r.daily.excluded) || r.daily.excluded.some((id: unknown) => !s.completions.some((c: any) => c.id === id && c.run === r.id && c.at === r.daily.from)))) fail();
      const dates = new Set();
      for (const d of r.daily.days) {
        if (!validDate(d.date) || dates.has(d.date) || d.start !== Math.max(startOf(d.date), r.daily.from) || !validEnd(d.date, d.end) || d.start >= d.end || d.start > s.lastSeen || !Number.isFinite(d.base) || d.base < 0 || !Array.isArray(d.revisions) || !d.revisions.length || d.revisions.length > 100000 || d.revisions[0].at !== d.start) fail();
        if (d.settledAt !== undefined && (d.settledAt !== s.dayBoundaryFrom || d.settledAt <= d.start || d.settledAt >= d.end)) fail();
        dates.add(d.date);
        for (let j = 0; j < d.revisions.length; j++) {
          const revision = d.revisions[j];
          if (revision.taskDatesApplied !== undefined && revision.taskDatesApplied !== true) fail();
          if (revision.until !== undefined && (s.midnightFrom === undefined || d.end !== s.midnightFrom || revision.until !== dayStart(addDays(d.date, 1), s.zone, s.dayBoundaryFrom ?? Infinity) || revision.until <= d.end)) fail();
          if (!time(revision.at) || revision.at < d.start || revision.at >= d.end || revision.at > s.lastSeen || j > 0 && revision.at < d.revisions[j - 1].at || !Array.isArray(revision.rewards) || new Set(revision.rewards.map((e: any) => e.item)).size !== revision.rewards.length || revision.rewards.some((e: any) => !itemIds.has(e.item) || ![5, 12, 20].includes(e.percent))) fail();
        }
      }
    }
    if (r.effects !== undefined && (!Array.isArray(r.effects) || !unique(r.effects) || r.effects.some((e: any) => !time(e.at) || e.at < r.start || typeof e.factor !== 'number' || !Number.isFinite(e.factor) || e.factor < .9 || e.factor > 1.3))) fail();
    previousEnd = r.ended ?? Infinity;
  }
  const runIds = new Set(s.runs.map((r: any) => r.id));
  const seen = new Set<string>();
  for (const c of s.completions) {
    if ((c.recordedAt !== undefined && (!time(c.recordedAt) || c.recordedAt < c.at || c.recordedAt > s.lastSeen)) || (c.rewardUnit !== undefined && c.rewardUnit !== 'percent') || (c.kind !== undefined && !['habit', 'task', 'quit'].includes(c.kind)) || (c.quitOutcome !== undefined && (c.kind !== 'quit' || !['relapse', 'milestone'].includes(c.quitOutcome) || c.rewardUnit !== 'percent' || !validPercent(c.quitOutcome === 'relapse' ? -c.reward : c.reward))) || (c.reward !== undefined && !(c.kind === 'quit' ? typeof c.reward === 'number' && Number.isFinite(c.reward) && Math.abs(c.reward) <= 100 : [5, 12, 20].includes(c.reward))) || !itemIds.has(c.item) || !validDate(c.date) || !time(c.at) || c.date !== dateAt(c.at, s.zone, boundaryFrom) || (c.undone !== null && (!time(c.undone) || c.undone < c.at || c.undone > s.lastSeen)) || (c.run !== null && !runIds.has(c.run))) fail();
    if (!c.undone) { const item = s.items.find((i: any) => i.id === c.item); const key = `${c.item}/${(c.kind ?? item.kind) === 'task' ? 'task' : c.date}/${c.quitOutcome ?? ''}`; if (seen.has(key)) fail(); seen.add(key); }
    const runIndex = s.runs.findIndex((r: any) => r.id === c.run), run = s.runs[runIndex];
    // Undo can reveal a zero before a later recorded completion. Keep that audit record with zero gain.
    if (run && (c.at < run.start || (s.runs[runIndex + 1] && c.at > s.runs[runIndex + 1].start))) fail();
  }
  const planDates = new Set<string>();
  for (const p of s.plans) {
    if (!validDate(p.date) || planDates.has(p.date) || p.zone !== s.zone || !time(p.start) || !time(p.end) || p.start !== startOf(p.date) || !validEnd(p.date, p.end) || !Array.isArray(p.entries)) fail();
    planDates.add(p.date); const ids = new Set();
    for (const e of p.entries) {
      const item = s.items.find((i: any) => i.id === e.item), version: any = item && versionAt(item.versions, p.date);
      if (!item || (version?.kind ?? item.kind) === 'task' || !categoryIds.has(e.category) || !versionAt(s.categories.find((c: any) => c.id === e.category).versions, p.date) || !AXES.includes(e.axis) || ids.has(e.item)) fail();
      ids.add(e.item);
    }
  }
  if (s.items.some((i: any) => i.created > s.lastSeen) || s.completions.some((c: any) => c.at > s.lastSeen)) fail();
  if (s.preferences?.categoryColors !== undefined && (!s.preferences.categoryColors || typeof s.preferences.categoryColors !== 'object' || Array.isArray(s.preferences.categoryColors) || Object.entries(s.preferences.categoryColors).some(([key, value]) => !CATEGORIES.some(c => c.id === key) || !AVAILABLE_CATEGORY_COLORS.includes(value as string)))) fail();
  if (s.preferences?.appearance !== undefined && !['light', 'dark'].includes(s.preferences.appearance)) fail();
  for (const key of ['sounds', 'haptics', 'quits']) if (s.preferences?.[key] !== undefined && typeof s.preferences[key] !== 'boolean') fail();
  if (s.profilePicture !== undefined && !validProfilePicture(s.profilePicture)) fail();
  if (s.milestoneRewards !== undefined && (!Array.isArray(s.milestoneRewards) || s.milestoneRewards.length > GOALS.length || new Set(s.milestoneRewards.map((c: any) => c.goal)).size !== s.milestoneRewards.length || s.milestoneRewards.some((c: any) => !GOALS.some(goal => goal.value === c.goal) || !runIds.has(c.run) || !time(c.at) || c.at < s.runs.find((r: any) => r.id === c.run).start || c.at > s.lastSeen))) fail();
  if (s.milestoneRewards?.some((claim: any) => {
    const history: State = {
      ...s,
      milestoneRewards: s.milestoneRewards.filter((prior: any) => prior.at < claim.at),
      completions: s.completions
        .filter((completion: State['completions'][number]) => (completion.recordedAt ?? completion.at) <= claim.at)
        .map((completion: State['completions'][number]) => completion.undone !== null && completion.undone > claim.at
          ? { ...completion, undone: null }
          : completion),
    };
    return !stockGoalRuns(history, claim.at).has(claim.goal);
  })) fail();
  if (s.chartTheme !== undefined && !GOALS.some(goal => goal.value === s.chartTheme)) fail();
  if (s.title !== undefined && !GOALS.some(goal => goal.title === s.title)) fail();
  // Whitelist persisted user data: imported purchase/consent flags never enter the app.
  const primaryPersonalGoalId = personalGoals?.find(goal => goal.id === s.primaryPersonalGoalId)?.id;
  return { ...(primaryPersonalGoalId ? { primaryPersonalGoalId } : {}), ...(personalGoals ? { personalGoals } : personalGoal ? { personalGoal } : {}), ...(s.dayBoundaryFrom !== undefined ? { dayBoundaryFrom: s.dayBoundaryFrom } : {}), ...(s.midnightFrom !== undefined ? { midnightFrom: s.midnightFrom } : {}), ...(s.profilePicture ? { profilePicture: s.profilePicture } : {}), ...(s.title ? { title: s.title } : {}), ...(s.chartTheme !== undefined ? { chartTheme: s.chartTheme } : {}), ...(s.milestoneRewards ? { milestoneRewards: s.milestoneRewards } : {}), schema: 1, lastSeen: s.lastSeen, zone: s.zone, onboarded: s.onboarded, categories: s.categories, items: s.items, plans: s.plans, runs: s.runs, completions: s.completions, preferences: { ...(s.preferences?.appearance !== undefined ? { appearance: s.preferences.appearance } : {}), habit: null, run: null, days: 7, zero: false, habits: true, tasks: true, category: 'all', ...(s.preferences?.sounds !== undefined ? { sounds: s.preferences.sounds } : {}), ...(s.preferences?.haptics !== undefined ? { haptics: s.preferences.haptics } : {}), ...(s.preferences?.categoryColors ? { categoryColors: s.preferences.categoryColors } : {}) } };
}
