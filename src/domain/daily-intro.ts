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

type PreviewKey = { key: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

export function introPreviewForKey(event: PreviewKey, editing: boolean) {
  if (editing || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  if (event.key === '5') return 'daily-preview';
  if (event.key === '6') return 'quick-preview';
  return null;
}
