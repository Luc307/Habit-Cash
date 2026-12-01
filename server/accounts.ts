import { ApiError, CompetitiveService } from './service';
import { accountData, type AccountData } from '../src/domain/account';
import { parseBackup } from '../src/data/validate';
import { normalizeUsername, validUsername } from '../src/domain/username';
import { prepareJpeg } from './jpeg';

export class AccountService {
  constructor(readonly service: CompetitiveService) {
    service.db.exec('CREATE TABLE IF NOT EXISTS account_data(user TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, revision INTEGER NOT NULL, json TEXT NOT NULL)');
  }
  register(input: Record<string, unknown>) { return this.service.authenticate(input, true); }
  login(input: Record<string, unknown>) { return this.service.authenticate(input, false); }
  rename(user: string, value: unknown) {
    const username = typeof value === 'string' ? normalizeUsername(value) : '';
    if (!validUsername(username)) throw new ApiError('Use 3–24 letters, numbers or underscores for your account name.');
    try { this.service.db.prepare('UPDATE accounts SET username=?,name=? WHERE id=?').run(username, username, user); }
    catch (error) {
      const taken = this.service.db.prepare('SELECT id FROM accounts WHERE username=? COLLATE NOCASE').get(username) as { id: string } | undefined;
      if (taken && taken.id !== user) throw new ApiError('This account name is already taken. Choose another one.', 409);
      throw error;
    }
  }
  data(user: string): AccountData {
    const row = this.service.db.prepare('SELECT revision,json FROM account_data WHERE user=?').get(user) as { revision: number; json: string } | undefined;
    return row ? { revision: row.revision, state: JSON.parse(row.json) } : { revision: 0, state: null };
  }
  delete(user: string) { return this.service.deleteAccount(user); }
  save(user: string, input: Record<string, unknown>): AccountData {
    const current = this.data(user);
    if (!Number.isSafeInteger(input.revision) || input.revision !== current.revision) throw new ApiError('Another device has changed your account. Choose which version to keep.', 409);
    let state;
    try { state = accountData(parseBackup(JSON.stringify(input.state))); }
    catch { throw new ApiError('Account data is invalid. Your saved account data has not changed.'); }
    // Older clients can still sync habits without replacing the newer goal list.
    if (state.personalGoals === undefined && current.state?.personalGoals) {
      const itemIds = new Set(state.items.map(item => item.id));
      state.personalGoals = current.state.personalGoals.map(goal => ({
        ...goal, habits: goal.habits.filter(id => itemIds.has(id)),
      }));
      delete state.personalGoal;
    }
    // Older clients omit notes. An explicit null clears them.
    const previousGoals = new Map(current.state?.personalGoals?.map(goal => [goal.id, goal]));
    for (const goal of state.personalGoals ?? []) {
      const previousNotes = previousGoals.get(goal.id)?.notes;
      if (goal.notes === undefined && previousNotes !== undefined) goal.notes = previousNotes;
    }
    const previousPrimary = current.state?.primaryPersonalGoalId;
    const uploaded = input.state;
    // New clients send null for automatic selection. Old clients omit the field.
    if (uploaded && typeof uploaded === 'object' && !('primaryPersonalGoalId' in uploaded)
      && previousPrimary && state.personalGoals?.some(goal => goal.id === previousPrimary)) {
      state.primaryPersonalGoalId = previousPrimary;
    }
    if (state.profilePicture) state.profilePicture = prepareJpeg(state.profilePicture, 200000, 512);
    if (current.state?.dayBoundaryFrom !== undefined && state.dayBoundaryFrom !== current.state.dayBoundaryFrom) throw new ApiError('Update the app on this device before syncing daily plans.', 409);
    if (current.state?.midnightFrom !== undefined && state.midnightFrom !== current.state.midnightFrom) throw new ApiError('Update the app on this device before syncing daily plans.', 409);
    // Older clients may omit the activation date. Keep the canonical date for
    // the same daily budget so uploads cannot rewrite the formula's history.
    for (const run of state.runs) {
      const previous = current.state?.runs.find(previous => previous.id === run.id);
      if (run.daily && previous?.daily?.movementFrom !== undefined && previous.daily.from === run.daily.from) run.daily.movementFrom = Math.min(previous.daily.movementFrom, state.midnightFrom || Infinity);
      if (run.daily && previous?.daily?.curveFrom !== undefined && previous.daily.from === run.daily.from) run.daily.curveFrom = Math.min(previous.daily.curveFrom, state.midnightFrom || Infinity);
    }
    const revision = current.revision + 1;
    this.service.db.prepare('INSERT INTO account_data VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET revision=excluded.revision,json=excluded.json').run(user, revision, JSON.stringify(state));
    this.service.syncDailyPlanning(user, state);
    return { revision, state };
  }
}
