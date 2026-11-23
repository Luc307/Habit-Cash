import { dateAt, type State } from './model';

/** Called only on launch or foreground, never on a running app's clock ticks. */
export function claimDailyIntro(state: State, at: number): boolean {
  const day = dateAt(at, state.zone || Intl.DateTimeFormat().resolvedOptions().timeZone, state.dayBoundaryFrom ?? Infinity);
  const full = state.introDay !== day || (state.introClosedAt !== undefined && at - state.introClosedAt >= 4 * 3600000);
  state.introDay = day;
  delete state.introClosedAt;
  return full;
}
