import { complete, emptyState, initializeTracking, replay, RULES, saveItem, type State } from './model';

const publicAccountRoutes = new Set(['/delete-account', '/account', '/privacy', '/safety-privacy', '/terms', '/support', '/content-rules']);

export function shouldShowIntroOnRoute(platform: string, pathname: string): boolean {
  return platform !== 'web' || !publicAccountRoutes.has(pathname);
}

export type IntroHabit = { title: string; days: number[]; reward: number };

function habitInput(habit: IntroHabit, category: string) {
  return { ...habit, category, kind: 'habit' as const, due: null };
}

export function createIntroDemo(habit: IntroHabit, clock: number) {
  const simulation = emptyState();
  simulation.zone = 'UTC';
  initializeTracking(simulation, clock);
  const run = simulation.runs[0];
  saveItem(simulation, habitInput({ ...habit, days: [0, 1, 2, 3, 4, 5, 6] }, 'mind'), clock);
  complete(simulation, simulation.items[0].id, clock);
  return { before: RULES.initial, after: replay(simulation, clock)[run.id].value };
}

export function completeIntroduction(state: State, habit: IntroHabit, clock: number) {
  if (state.tourCompleted) return;
  if (!state.items.length) {
    const category = state.categories.find(value => value.id === 'mind') ?? state.categories[0];
    saveItem(state, habitInput(habit, category.id), clock);
    state.preferences.habits = true;
    state.preferences.category = 'all';
  }
  state.tourCompleted = true;
}


type ReplayKey = { key: string; repeat?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

export function shouldReplayIntroduction(event: ReplayKey, editing: boolean): boolean {
  return event.key === '6' && !editing && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}
