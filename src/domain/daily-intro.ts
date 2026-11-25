import type { State } from './model';

const returnDelayMs = 3 * 60_000;

export function needsDailyIntro(state: State, at: number, closedAt = state.introClosedAt): boolean {
  return closedAt !== undefined && at - closedAt > returnDelayMs;
}

type PreviewKey = { key: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

export function introPreviewForKey(event: PreviewKey, editing: boolean) {
  return event.key === '5' && !editing && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
    ? 'return-preview'
    : null;
}
