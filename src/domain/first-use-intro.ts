import type { State } from './model';

const publicAccountRoutes = new Set(['/delete-account', '/account', '/privacy', '/safety-privacy', '/terms', '/support', '/content-rules']);

export function shouldShowIntroOnRoute(platform: string, pathname: string): boolean {
  return platform !== 'web' || !publicAccountRoutes.has(pathname);
}

export type FundingPreference = 'ads' | 'one-time';
export const INTRO_PHASES = [
  { icon: 'Tracking', title: 'Your work.\nA stock market.', copy: 'Turn daily effort into fictional stock. No real money.', duration: 2400 },
  { icon: 'Check', title: 'Small actions.\nReal progress.', copy: 'Set an objective and check it off. See your effort build over time.', duration: 3400 },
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
