import { boundaryFor, dateAt, type State } from './model';

/** Called only on launch or foreground, never on a running app's clock ticks. */
export function claimDailyIntro(state: State, at: number): boolean {
  const day = dateAt(at, state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, boundaryFor(state));
  const full = state.introPending === true || state.introDay !== day || (state.introClosedAt !== undefined && at - state.introClosedAt >= 4 * 3600000);
  state.introDay = day;
  if (full) state.introPending = true;
  delete state.introClosedAt;
  return full;
}

/** Preserve full-intro rules while skipping short playback for brief returns. */
export function claimSessionIntro(state: State, at: number): 'daily' | 'quick' | null {
  const closedAt = state.introClosedAt;
  if (claimDailyIntro(state, at)) return 'daily';
  return closedAt !== undefined && at - closedAt > 5 * 60_000 ? 'quick' : null;
}
