import { accountData, accountFingerprint, preserveDeviceState, syncDecision, type AccountData } from '../domain/account';
import { personalGoals } from '../domain/personal-stock-goal';
import { emptyState, type State } from '../domain/model';
import { competitiveRequest, NetworkError } from './competitive-api';

type Commit = (change: (state: State) => void | State) => Promise<boolean>;
// Called under the shared session lock, after competitive receipts are durable.
export async function syncAccount(user: string, token: string | null, current: () => State | null, commit: Commit, choice?: 'device' | 'account', request = competitiveRequest): Promise<boolean> {
  const local = current();
  if (!local) throw Error('Device data is still loading.');
  if (local.cloud && local.cloud.account !== user) throw Error('Sign out of the previous account first.');
  const baseline = local.cloud ?? { account: user, revision: 0, dirty: !!local.profilePicture || personalGoals(local).length > 0 || local.items.length > 0 || local.completions.length > 0 || local.runs.length > 1 || JSON.stringify(local.categories) !== JSON.stringify(emptyState().categories), syncedAt: 0 };
  // Bind ownership durably before the network request, including when it fails offline.
  if (!local.cloud && !await commit(s => { s.cloud = baseline; })) throw Error('Could not save account status. Retry.');
  const remote = await request<AccountData>('/account-data', token);
  const bound = { ...local, cloud: baseline };
  let decision = choice === 'device' ? 'upload' : choice === 'account' ? 'download' : syncDecision(bound, remote);
  // A brand-new account adopts this device, including its current run.
  if (!remote.state) decision = 'upload';
  const fingerprint = accountFingerprint(local);
  let result = remote;
  if (decision === 'upload') {
    try {
      const { personalGoal: _, ...state } = accountData(local);
      result = await request<AccountData>('/account-data', token, {
        revision: remote.revision,
        state: { ...state, personalGoals: personalGoals(local), primaryPersonalGoalId: local.primaryPersonalGoalId ?? null },
      });
    } catch (error) {
      if (!(error instanceof NetworkError) || error.status !== 409) throw error;
      // Another device saved between the read and upload. Restore its latest copy.
      result = await request<AccountData>('/account-data', token);
      decision = 'download';
    }
  }
  if (!result.state) throw Error('Account data is unavailable. Retry.');
  const saved = await commit(s => {
    if (s.cloud && s.cloud.account !== user) throw Error('Account changed during synchronization. Retry.');
    if (accountFingerprint(s) !== fingerprint) {
      // An action saved during the request wins locally; upload it on the next pass.
      s.cloud = { account: user, revision: decision === 'upload' ? result.revision : baseline.revision, dirty: true, syncedAt: baseline.syncedAt };
      return;
    }
    if (decision === 'download' && local.cloud && !baseline.dirty && baseline.revision === result.revision) {
      // An unchanged poll must preserve current plans, run objects and screen selections.
      s.cloud = { ...baseline, syncedAt: Date.now() };
      return;
    }
    return { ...preserveDeviceState(result.state!, s), preferences: { ...s.preferences, sounds: result.state!.preferences.sounds, haptics: result.state!.preferences.haptics, categoryColors: result.state!.preferences.categoryColors }, competitive: s.competitive, cloud: { account: user, revision: result.revision, dirty: false, syncedAt: Date.now() } };
  });
  if (!saved) throw Error('Could not save synchronized data on this device. Retry.');
  return true;
}
