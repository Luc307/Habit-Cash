import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup } from '../src/data/validate';
import { accountData, accountFingerprint, preserveDeviceState } from '../src/domain/account';
import { restoreState, storedState } from '../src/data/persistence';
import { complete, emptyState, replay, saveItem, startRun, touch } from '../src/domain/model';

const START = Date.parse('2026-10-17T12:00:00Z');

test('sign-out and backup replacement retain completion without importing it from another device', () => {
  const local = { ...populatedState(), tourCompleted: true, introFunding: 'one-time' as const };
  const signedOut = preserveDeviceState(emptyState(), local);
  assert.equal(signedOut.tourCompleted, true);
  assert.equal(signedOut.introFunding, 'one-time');
  assert.equal(signedOut.items.length, 0);
  assert.equal(preserveDeviceState(populatedState(), local).tourCompleted, true);
  assert.notEqual(preserveDeviceState(local, emptyState()).tourCompleted, true);
  assert.equal(preserveDeviceState(local, emptyState()).introFunding, undefined);
  assert.equal('introFunding' in accountData(local), false);
  assert.equal('introFunding' in parseBackup(JSON.stringify(local)), false);
  assert.equal(restoreState(storedState(local)).introFunding, 'one-time');
  assert.equal(local.items.length, 1);
});

test('tour completion stays on this device across reload and never enters account or backup data', () => {
  const state = populatedState();
  const before = accountFingerprint(state);
  Object.assign(state, { tourCompleted: true });
  assert.equal(restoreState(JSON.parse(JSON.stringify(storedState(state)))).tourCompleted, true);
  assert.equal('tourCompleted' in accountData(state), false);
  assert.equal(accountFingerprint(state), before);
  assert.equal('tourCompleted' in parseBackup(JSON.stringify(state)), false);
});
function populatedState() {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Read offline', kind: 'task', category: 'mind', days: [], due: null, color: '#80FFE8' }, START);
  startRun(state, START);
  complete(state, state.items[0].id, START);
  state.preferences.days = 90;
  state.preferences.categoryColors = { focus: '#80FFE8' };
  state.categories[0].name = 'Custom category';
  return state;
}

test('MVP reset clears all legacy user data and preferences once', () => {
  const legacy = populatedState();
  const cleared = restoreState(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(cleared, emptyState());
  assert.equal(legacy.items.length, 1);
  assert.deepEqual(restoreState(null), emptyState());
  assert.deepEqual(restoreState(undefined), emptyState());

  const fresh = populatedState();
  for (let launch = 0; launch < 3; launch++) {
    assert.deepEqual(restoreState(JSON.parse(JSON.stringify(storedState(fresh)))), fresh);
  }
  // Backup imports also go through storedState when committed, so keep their data.
  assert.deepEqual(restoreState(storedState(legacy)), legacy);
  assert.throws(() => restoreState({ generation: 2, state: legacy }), /Unsupported/);
  assert.throws(() => restoreState('corrupt'), /could not be read/);
});

test('saved progress survives cold reload and several offline days', () => {
  const state = populatedState();
  const reopened = restoreState(JSON.parse(JSON.stringify(storedState(state))));
  const later = START + 72 * 3600000;
  touch(reopened, later);
  assert.deepEqual(reopened.items, state.items);
  assert.deepEqual(reopened.completions, state.completions);
  assert.deepEqual(replay(reopened, later), replay(state, later));
  const savedAgain = restoreState(JSON.parse(JSON.stringify(storedState(reopened))));
  assert.deepEqual(savedAgain, reopened);
});


test('appearance survives reload and backup import without creating sync conflicts', () => {
  const state = populatedState();
  const before = accountFingerprint(state);
  for (const appearance of ['light', 'dark'] as const) {
    state.preferences.appearance = appearance;
    assert.equal(restoreState(JSON.parse(JSON.stringify(storedState(state)))).preferences.appearance, appearance);
    assert.equal(parseBackup(JSON.stringify(state)).preferences.appearance, appearance);
    assert.equal(accountFingerprint(state), before);
  }
  delete state.preferences.appearance;
  assert.equal(parseBackup(JSON.stringify(state)).preferences.appearance, undefined);
  assert.throws(() => parseBackup(JSON.stringify({ ...state, preferences: { ...state.preferences, appearance: 'invalid' } })), /Invalid backup/);
});
