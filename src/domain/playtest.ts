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
export type PlaytestFeedback = {
  id: string;
  area: keyof typeof playtestFeedbackAreas;
  mood: keyof typeof playtestFeedbackMoods;
  message: string;
  version: string;
};

export function validPlaytestFeedback(value: Record<string, unknown>): value is Record<string, unknown> & PlaytestFeedback {
  return Object.keys(value).length === 5 &&
    typeof value.id === 'string' && /^[a-z0-9-]{12,64}$/.test(value.id) &&
    typeof value.area === 'string' && Object.hasOwn(playtestFeedbackAreas, value.area) &&
    typeof value.mood === 'string' && Object.hasOwn(playtestFeedbackMoods, value.mood) &&
    typeof value.message === 'string' && value.message.trim().length >= 10 && value.message.length <= 2000 &&
    typeof value.version === 'string' && /^[a-z0-9][a-z0-9.+-]{0,63}$/i.test(value.version);
}
