import type { State } from './model';

export type AccountSync = { account: string; revision: number; dirty: boolean; syncedAt: number };
export type AccountData = { state: State | null; revision: number };

/** Replacing account content must not import or erase this device's introductions. */
export function preserveDeviceState(incoming: State, local: State): State {
  return { ...incoming, celebrationDay: local.celebrationDay, introDay: local.introDay, introClosedAt: local.introClosedAt, introPending: local.introPending, tourCompleted: local.tourCompleted, introFunding: local.introFunding };
}

// Session data and competitive outboxes belong to this device, never the cloud copy.
export function accountData(state: State): State {
  const { competitive: _, cloud: __, introDay: ___, introClosedAt: ____, introPending: _____, tourCompleted: ______, introFunding: _______, celebrationDay: ________, ...data } = state;
  return data;
}
export function competitionPlanning(state: State): State {
  const { personalGoal: _, personalGoals: __, primaryPersonalGoalId: ___, ...data } = accountData(state);
  return data;
}

export function accountFingerprint(state: State): string {
  const { lastSeen: _, plans: __, preferences: ___, ...data } = accountData(state);
  // Clock ticks and viewing another screen are not user edits.
  return JSON.stringify({ ...data, preferences: { sounds: state.preferences.sounds, haptics: state.preferences.haptics, categoryColors: state.preferences.categoryColors } });
}
export function syncDecision(local: State, remote: AccountData): 'upload' | 'download' {
  // The account copy takes priority when another device has changed it.
  if (local.cloud?.dirty && local.cloud.revision === remote.revision) return 'upload';
  return 'download';
}
