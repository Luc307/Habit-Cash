import { boundaryFor, dateAt, type State } from './model';

export function needsDailyIntro(state: State, at: number, closedAt = state.introClosedAt): boolean {
  const day = dateAt(at, state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, boundaryFor(state));
  return state.introPending === true || state.introDay !== day || (closedAt !== undefined && at - closedAt >= 4 * 3600000);
}

/** Called only on launch or foreground, never on a running app's clock ticks. */
export function claimDailyIntro(state: State, at: number): boolean {
  const full = needsDailyIntro(state, at);
  const day = dateAt(at, state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, boundaryFor(state));
  state.introDay = day;
  if (full) state.introPending = true;
  delete state.introClosedAt;
  return full;
}
