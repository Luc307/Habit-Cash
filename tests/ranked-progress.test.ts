import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, type Completion } from '../src/domain/model';
import { rankedObjectives } from '../src/domain/ranked-progress';
import { rankedTestMatch } from '../src/domain/ranked-testing';

test('competitive objectives contain only completed positive work from this round, including submitted work', () => {
  const state = emptyState(), match = rankedTestMatch('owner', 0, 1000).match!;
  state.items = ['checked', 'pending', 'undone', 'earlier', 'backfilled', 'relapse', 'future'].map(id => ({ id, title: id, kind: 'habit', due: null, created: 0, versions: [] }));
  const completion = (item: string, changes: Partial<Completion> = {}): Completion => ({ id: `${item}-completion`, item, date: '2026-11-01', at: 1500, recordedAt: 1500, run: null, undone: null, reward: 12, ...changes });
  state.completions = [completion('checked'), completion('undone', { undone: 1600 }), completion('earlier', { at: 900, recordedAt: 900 }), completion('backfilled', { at: 900 }), completion('relapse', { quitOutcome: 'relapse', reward: -5 }), completion('future', { at: 2500, recordedAt: 2500 })];
  assert.deepEqual(rankedObjectives(state, match, 2000).map(row => row.item.id), ['checked']);
  match.evidence.push({ id: 'photo', user: 'owner', completion: 'checked-completion', slot: 1, at: 1800, status: 'accepted', voted: false, flags: 0 });
  assert.equal(rankedObjectives(state, match, 2000)[0].completion.id, 'checked-completion');
  state.completions.push(completion('pending', { at: 1900, recordedAt: 1900 }));
  assert.deepEqual(rankedObjectives(state, match, 2000).map(row => row.item.id), ['checked', 'pending']);
});
