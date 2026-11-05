import test from 'node:test';
import assert from 'node:assert/strict';
import { complete, emptyState, type Completion } from '../src/domain/model';
import { rankedStart } from '../src/domain/ranked';
import { rankedObjectives } from '../src/domain/ranked-progress';
import { rankedTestMatch } from '../src/domain/ranked-testing';

test('competitive objectives contain only completed positive work from this round, including submitted work', () => {
  const state = emptyState(), match = rankedTestMatch('owner', 0, 1000).match!;
  state.items = ['checked', 'pending', 'undone', 'earlier', 'backfilled', 'relapse', 'future'].map(id => ({ id, title: id, kind: 'habit', due: null, created: 0, versions: [] }));
  const completion = (item: string, changes: Partial<Completion> = {}): Completion => ({ id: `${item}-completion`, item, date: '2026-11-01', at: 1500, recordedAt: 1500, run: null, undone: null, reward: 12, ...changes });
  state.completions = [completion('checked'), completion('undone', { undone: 1600 }), completion('earlier', { at: 900, recordedAt: 900 }), completion('backfilled', { at: 900 }), completion('relapse', { quitOutcome: 'relapse', reward: -5 }), completion('future', { at: 2500, recordedAt: 2500 })];
  assert.deepEqual(rankedObjectives(state, match, 2000).map(row => row.item.id), ['checked']);
  match.evidence.push({ id: 'photo', user: 'owner', completion: 'checked-completion', slot: 1, at: 1800, status: 'accepted', voted: false, flags: 0 });
  assert.equal(rankedObjectives(state, match, 2000)[0].completion!.id, 'checked-completion');
  state.completions.push(completion('pending', { at: 1900, recordedAt: 1900 }));
  assert.deepEqual(rankedObjectives(state, match, 2000).map(row => row.item.id), ['checked', 'pending']);
});

test('next-day lobby start stays at midnight Berlin through both daylight-saving changes', () => {
  for (const [now, expected] of [
    ['2026-03-28T12:00:00Z', '2026-03-28T23:00:00.000Z'],
    ['2026-03-29T12:00:00Z', '2026-03-29T22:00:00.000Z'],
    ['2026-10-24T12:00:00Z', '2026-10-24T22:00:00.000Z'],
    ['2026-10-25T12:00:00Z', '2026-10-25T23:00:00.000Z'],
    ['2026-11-01T00:30:00Z', '2026-11-01T23:00:00.000Z'],
    ['2026-07-01T23:30:00Z', '2026-07-02T22:00:00.000Z'],
  ]) assert.equal(new Date(rankedStart(Date.parse(now))).toISOString(), expected);
});

test('scheduled objectives are prefilled; completing one preserves its row for evidence', () => {
  const now = Date.parse('2026-11-01T12:00:00Z');
  const state = emptyState(); state.zone = 'UTC';
  state.items = ['habit', 'task', 'archived', 'off-day', 'quit'].map(id => ({
    id, title: id, kind: id === 'task' ? 'task' : id === 'quit' ? 'quit' : 'habit', due: null, created: now - 86400000,
    versions: [{ from: '2020-01-01', category: 'mind', days: id === 'off-day' ? [1] : [0,1,2,3,4,5,6], archived: id === 'archived', reward: 12 }],
  }));
  const match = rankedTestMatch('owner', 0, now - 1000).match!;
  let rows = rankedObjectives(state, match, now);
  assert.deepEqual(rows.map(row => row.item.id), ['habit', 'task', 'off-day']);
  assert.ok(rows.every(row => !row.completion));
  assert.equal(rows.find(row => row.item.id === 'off-day')?.blocked, 'Not scheduled today');
  const key = rows[0].key;
  complete(state, 'habit', now);
  rows = rankedObjectives(state, match, now);
  assert.equal(rows[0].key, key);
  assert.equal(rows[0].completion?.item, 'habit');
});


test('objectives completed before a round remain visible without granting competition credit', () => {
  const now = Date.parse('2026-11-01T12:00:00Z');
  const state = emptyState(); state.zone = 'UTC';
  state.items = [{ id: 'habit', title: 'Read', kind: 'habit', due: null, created: now - 86400000,
    versions: [{ from: '2020-01-01', days: [0,1,2,3,4,5,6], category: 'mind', archived: false }] }];
  complete(state, 'habit', now - 10000);
  const match = rankedTestMatch('owner', 0, now).match!;
  const rows = rankedObjectives(state, match, now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].completion?.item, 'habit');
  assert.equal(rows[0].blocked, 'Completed outside this round');
  assert.equal(match.evidence.length, 0);
});
