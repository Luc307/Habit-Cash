import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, touch } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

test('feedback preferences survive backups, accept older data and reject invalid flags', () => {
  const state = emptyState();
  touch(state, Date.now());
  assert.equal(parseBackup(JSON.stringify(state)).preferences.sounds, undefined);
  state.preferences.sounds = false;
  state.preferences.haptics = true;
  const restored = parseBackup(JSON.stringify(state));
  assert.equal(restored.preferences.sounds, false);
  assert.equal(restored.preferences.haptics, true);
  for (const key of ['sounds', 'haptics']) {
    const invalid = JSON.parse(JSON.stringify(state));
    invalid.preferences[key] = 'false';
    assert.throws(() => parseBackup(JSON.stringify(invalid)), /Invalid backup/);
  }
});
