import test from 'node:test';
import assert from 'node:assert/strict';
import { rankedTestFinish, rankedTestMatch, rankedTestProgress, rankedTestUpload, rankedTestStart, rankedTestState } from '../src/domain/ranked-testing';
import { complete, emptyState, type Completion } from '../src/domain/model';
import { rankedCommunity } from '../src/domain/ranked-progress';
test('ranked simulation uses habit percentages, preserves source and never changes real rating', () => {
  const initial = rankedTestMatch('owner', 100, 1234);
  let next = initial;
  for (let i = 0; i < 5; i++) next = rankedTestProgress(next, 'owner', 1500);
  assert.equal(initial.match!.players[0].score, 0);
  assert.equal(next.match!.challenge, 'habits');
  assert.equal(next.match!.players[0].score, 25);
  const finished = rankedTestFinish(next);
  assert.equal(finished.rating, 100);
  assert.equal(finished.history[0].players[0].change, 30);
  assert.equal(finished.history[0].players[0].rank, 1);
  assert.equal(finished.match, null);
});
test('test evidence appears immediately, preserves completion time, credits once, and stays isolated', () => {
  const initial = rankedTestProgress(rankedTestMatch('owner', 100, 1000), 'owner', 1100);
  const completion: Completion = { id: 'completed-habit', item: 'habit', date: '2026-11-01', at: 1200, recordedAt: 1200, run: null, undone: null, reward: 12 };
  const next = rankedTestUpload(initial, 'owner', completion, 'Read a chapter', 1500);
  assert.equal(initial.match!.evidence.length, 0);
  assert.equal(next.rating, 100);
  assert.equal(next.match!.players[0].score, 17);
  assert.equal(next.match!.evidence[0].completedAt, 1200);
  assert.equal(next.match!.evidence[0].at, 1500);
  assert.equal(next.match!.evidence[0].caption, 'Read a chapter');
  assert.equal(rankedCommunity(next.match!, 1500).players[0].points.at(-1)!.value, 117);
  const retry = rankedTestUpload(next, 'owner', completion, 'Read a chapter', 1600);
  assert.equal(retry.match!.evidence.length, 1);
  assert.equal(retry.match!.players[0].score, 17);
  assert.throws(() => rankedTestUpload(initial, 'owner', { ...completion, undone: 1300 }, 'Undone', 1500), /Complete this objective/);
  assert.throws(() => rankedTestUpload({ ...initial, match: { ...initial.match!, id: 'real-round' } }, 'owner', completion, 'Read', 1500), /test round/);
});


test('test lobby waits for its deadline or starts immediately without changing the source', () => {
  const lobby = rankedTestMatch('owner', 100, 10000);
  assert.equal(rankedTestProgress(lobby, 'owner', 9000).match!.players[0].score, 0);
  const completion: Completion = { id: 'c', item: 'habit', date: '2026-11-01', at: 9000, run: null, undone: null };
  assert.throws(() => rankedTestUpload(lobby, 'owner', completion, 'Read', 9000), /no longer accepts/);
  const started = rankedTestStart(lobby, 9000);
  assert.equal(started.match!.startsAt, 9000);
  assert.equal(started.match!.endsAt - started.match!.startsAt, 86400000);
  assert.equal(lobby.match!.startsAt, 10000);
  assert.equal(rankedTestStart(started, 9500).match!.startsAt, 9000);
});

test('test objectives replay earlier completions locally and retain new Home completions', () => {
  const now = Date.parse('2026-11-01T12:00:00Z');
  const state = emptyState(); state.zone = 'UTC';
  state.items = [{ id: 'habit', title: 'Read', kind: 'habit', due: null, created: now - 86400000,
    versions: [{ from: '2020-01-01', days: [0,1,2,3,4,5,6], category: 'mind', archived: false }] }];
  complete(state, 'habit', now - 10000);
  const match = rankedTestMatch('owner', 0, now).match!;
  const simulated = rankedTestState(state, match, []);
  assert.equal(simulated.completions.length, 0);
  assert.equal(state.completions.length, 1);
  const uploaded = complete(simulated, 'habit', now + 1000)!;
  const after = rankedTestState(state, match, [uploaded]);
  assert.equal(after.completions[0].id, uploaded.id);
  assert.equal(state.completions.length, 1);
  state.completions[0].undone = now + 2000;
  complete(state, 'habit', now + 3000);
  assert.ok(rankedTestState(state, match, []).completions.some(c => c.at === now + 3000));
});
