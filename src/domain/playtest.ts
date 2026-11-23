export const playtestDay = 86_400_000;
export const playtestDuration = 14 * playtestDay;
export const playtestThoughtsLimit = 1000;
export const validPlaytestSource = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(value);

export const playtestQuestions = {
  reason: { prompt: 'What most often got in your way?', answers: {
    forgot: 'I forgot to open it', time: 'I was busy', confusing: 'I got stuck or confused',
    bug: 'Something broke', motivation: 'It stopped feeling useful', competition: 'I could not find people to play with',
    none: 'Nothing got in my way', other: 'Something else',
  } },
  favorite: { prompt: 'What would you keep?', answers: {
    chart: 'Watching my stock grow', planning: 'Planning and checking in', community: 'Community rounds',
    ranked: 'Ranked challenges', none: 'Nothing yet',
  } },
  return: { prompt: 'Would you use Habit Cash again next week?', answers: {
    yes: 'Yes', maybe: 'Maybe', no: 'No',
  } },
} as const;

export type PlaytestQuestion = keyof typeof playtestQuestions;
export const playtestQuestionKeys = Object.keys(playtestQuestions) as PlaytestQuestion[];

export const playtestFeedbackAreas = {
  onboarding: 'Getting started', habits: 'Habits and check-ins', chart: 'Stock chart',
  community: 'Community rounds', competitive: 'Competitive', other: 'Something else',
} as const;
export const playtestFeedbackMoods = { helpful: 'Helpful', mixed: 'Mixed', frustrating: 'Frustrating' } as const;
