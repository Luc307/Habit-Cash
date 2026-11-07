import type { State } from './model';

export type FundingPreference = 'ads' | 'one-time';
export const INTRO_PHASES = [
  { icon: 'Tracking', title: 'Your work.\nA stock market.', copy: 'Turn daily effort into fictional stock. No real money.', duration: 3300 },
  { icon: 'Habits', title: 'Invest in\nyour day.', copy: 'Habits, tasks, things to quit. Your daily work sets the plan.', duration: 5500 },
  { icon: 'Check', title: 'Work done.\nStock up.', copy: 'Check off completed actions. Unfinished plans can lower your stock.', duration: 6500 },
  { icon: 'Tracking', title: 'Watch your\nprogress.', copy: 'Track your stock, streaks and daily progress.', duration: 6500 },
  { icon: 'Community', title: 'Support\nTracker.', copy: 'Choose one option to continue.', duration: null },
] as const;

export function canAdvanceIntroduction(phase: number, elapsedMs: number): boolean {
  return Number.isInteger(phase) && phase > 0 && phase < INTRO_PHASES.length - 1 && elapsedMs >= 1000;
}

export function completeIntroduction(state: State, phase: number, preference: unknown): boolean {
  if (phase !== INTRO_PHASES.length - 1 || (preference !== 'ads' && preference !== 'one-time')) return false;
  state.tourCompleted = true;
  state.introFunding = preference;
  return true;
}

type ReplayKey = { key: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

export function shouldReplayIntroduction(event: ReplayKey, editing: boolean): boolean {
  return event.key === '6' && !editing && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}
