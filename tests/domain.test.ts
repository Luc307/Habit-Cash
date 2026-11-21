import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, startRun, replay, saveItem, complete, undo, dayStart, dateAt, dueAt, touch, planFor, attributes, streak, money, chartPoints } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';

const HOUR = 3600000, START = Date.parse('2027-01-12T00:00:00Z');
function setup(count = 1) {
  const s = emptyState(); s.zone = 'UTC';
  for (let i = 0; i < count; i++) saveItem(s, { title: `Action ${i}`, kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, START);
  startRun(s, START); s.runs[0].rules = { version: 1, initial: 100, hourly: .5, gain: 6, cap: 24 }; return s;
}
const value = (s: ReturnType<typeof setup>, at: number) => replay(s, at)[s.runs.at(-1)!.id];
test('real-time loss, exact zero, tiny positive and no revival', () => {
  const s = setup(); assert.equal(value(s, START).value, 100); assert.equal(value(s, START + HOUR).value, 99.5); assert.equal(value(s, START + 24 * HOUR).value, 88);
  assert.equal(value(s, START + 200 * HOUR).ended, START + 200 * HOUR);
  assert.equal(value(s, START + 1000 * HOUR).value, 0);
  assert.equal(money(value(s, START + 200 * HOUR - 1000).value), '< $ 0.01');
  complete(s, s.items[0].id, START + 216 * HOUR); assert.equal(s.completions[0].run, null); assert.equal(value(s, START + 216 * HOUR).value, 0);
});
test('atomic action identity, daily cap, fifth tracked and undo replay', () => {
  const s = setup(5), at = START + HOUR;
  for (const i of s.items) { complete(s, i.id, at); complete(s, i.id, at); }
  assert.equal(s.completions.length, 5); assert.equal(value(s, at).value, 123.5);
  assert.equal(value(s, at).gains[s.completions[4].id], 0);
  undo(s, s.completions[0].id, at); assert.equal(value(s, at).value, 123.5); assert.equal(value(s, at).gains[s.completions[4].id], 6);
});
test('offline fixture: 17 actions, 162 hours, stock 121', () => {
  const s = setup(3); const counts = [3, 2, 3, 1, 3, 3, 2];
  counts.forEach((count, day) => { for (let i = 0; i < count; i++) complete(s, s.items[i].id, START + day * 24 * HOUR + (i + 1) * HOUR); });
  assert.equal(value(s, START + 162 * HOUR).value, 121);
  const points = chartPoints(s, s.runs[0], START + 162 * HOUR, 7);
  assert.deepEqual(points.map(p => p.value), [100, 106, 106, 112, 106, 112, 118, 121]);
});
test('schedule and category edits apply today; legacy archive remains versioned', () => {
  const s = setup(), item = s.items[0];
  complete(s, item.id, START + HOUR);
  saveItem(s, { id: item.id, title: 'Renamed', kind: 'habit', category: 'body', days: [2, 3], due: null }, START + 2 * HOUR);
  assert.equal(planFor(s, '2027-01-12').entries[0].axis, 'Body');
  assert.equal(planFor(s, '2027-01-13').entries[0].axis, 'Body');
  item.versions.push({ ...item.versions.at(-1)!, from: '2027-01-13', archived: true });
  assert.equal(planFor(s, '2027-01-12').entries.length, 1); assert.equal(planFor(s, '2027-01-13').entries.length, 0);
});
test('new habits and tasks start immediately; tasks complete only once', () => {
  const s = setup();
  saveItem(s, { title: 'Later', kind: 'habit', category: 'mind', days: [0, 1, 2, 3, 4, 5, 6], due: null }, START + HOUR);
  assert.ok(planFor(s, '2027-01-12').entries.some(e => e.item === s.items[1].id));
  saveItem(s, { title: 'Now', kind: 'task', category: 'life', days: [], due: '2027-02-01' }, START + HOUR);
  complete(s, s.items[2].id, START + HOUR); complete(s, s.items[2].id, START + 25 * HOUR);
  assert.equal(s.completions.length, 1); assert.equal(value(s, START + HOUR).value, 105.5);
});
test('undo can expose earlier zero; ended runs remain read-only', () => {
  const s = setup(2); complete(s, s.items[0].id, START + 199 * HOUR);
  complete(s, s.items[1].id, START + 201 * HOUR);
  undo(s, s.completions[0].id, START + 202 * HOUR);
  assert.equal(s.runs[0].ended, START + 200 * HOUR);
  assert.equal(replay(s, START + 202 * HOUR)[s.runs[0].id].gains[s.completions[1].id], 0);
  assert.equal(parseBackup(JSON.stringify(s)).completions.length, 2);
  assert.throws(() => undo(s, s.completions[0].id, START + 202 * HOUR));
});
test('same-day restart keeps spent daily budget and completion identities', () => {
  const s = setup(5);
  // A completed run can end on a day whose budget has already been used.
  complete(s, s.items[0].id, START + 192 * HOUR);
  const end = value(s, START + 220 * HOUR).ended!; touch(s, end);
  startRun(s, end); s.runs.at(-1)!.rules = { version: 1, initial: 100, hourly: .5, gain: 6, cap: 24 };
  assert.equal(s.runs.length, 2); assert.equal(s.runs[0].ended, end);
  assert.equal(s.completions.length, 1);
  for (const i of s.items.slice(1)) complete(s, i.id, end);
  assert.equal(value(s, end).value, 118);
  complete(s, s.items[0].id, end); assert.equal(s.completions.length, 5);
});
test('DST boundaries use 23/25 hours; reversed clock grants no time', () => {
  assert.equal((dayStart('2027-03-29', 'Europe/Berlin') - dayStart('2027-03-28', 'Europe/Berlin')) / HOUR, 23);
  assert.equal((dayStart('2027-11-01', 'Europe/Berlin') - dayStart('2027-10-31', 'Europe/Berlin')) / HOUR, 25);
  const s = setup(); touch(s, START + 5 * HOUR); complete(s, s.items[0].id, START + HOUR);
  assert.equal(s.completions[0].at, START + 5 * HOUR); assert.equal(dateAt(s.completions[0].at, 'UTC'), '2027-01-12');
});
test('streak ignores rest days and open today; attributes count opportunities', () => {
  const s = emptyState(); s.zone = 'UTC'; saveItem(s, { title: 'Read', kind: 'habit', category: 'mind', days: [2, 4], due: null }, START); startRun(s, START); complete(s, s.items[0].id, START);
  assert.equal(streak(s, s.items[0].id, '2027-01-14'), 1); assert.equal(streak(s, s.items[0].id, '2027-01-15'), 0);
  const counts = attributes(s, '2027-01-14'); assert.deepEqual(counts.Mind, { completed: 1, planned: 2 }); assert.equal(counts.Body.planned, 0);
});
test('backup roundtrip, invalid schema/reference/date/duplicate rejected', () => {
  const s = setup(); complete(s, s.items[0].id, START + HOUR);
  assert.equal(parseBackup(JSON.stringify(s)).completions.length, 1);
  for (const mutate of [(s: any) => s.schema = 2, (s: any) => s.items[0].versions[0].category = 'missing', (s: any) => s.completions.push(s.completions[0]), (s: any) => s.items[0].due = '2027-02-30']) {
    const bad = structuredClone(s); mutate(bad); assert.throws(() => parseBackup(JSON.stringify(bad)));
  }
  assert.throws(() => parseBackup('{'));
});
test('no run means tracking only; starting never retroactively rewards', () => {
  const s = emptyState(); s.zone = 'UTC'; saveItem(s, { title: 'Read', kind: 'habit', category: 'mind', days: [2], due: null }, START);
  complete(s, s.items[0].id, START); startRun(s, START + HOUR); complete(s, s.items[0].id, START + HOUR);
  assert.equal(s.completions.length, 1); assert.equal(s.completions[0].run, null); assert.equal(value(s, START + HOUR).value, 100);
});
test('at exact zero completion cannot revive, next day budget resets', () => {
  const s = setup(5); complete(s, s.items[0].id, START + 200 * HOUR);
  assert.equal(s.completions[0].run, null); assert.equal(s.runs[0].ended, START + 200 * HOUR);
  const other = setup(5); other.items.forEach(i => complete(other, i.id, START));
  complete(other, other.items[0].id, START + 24 * HOUR);
  assert.equal(value(other, START + 24 * HOUR).value, 118);
});
test('editing restores a legacy archived item; validation does not mutate committed state', () => {
  const s = setup();
  s.items[0].versions[0].archived = true;
  saveItem(s, { id: s.items[0].id, title: 'New title', kind: 'habit', category: 'mind', days: [2], due: null }, START);
  assert.equal(s.items[0].versions.at(-1)!.archived, false);
  const saved = JSON.stringify(s), transaction = structuredClone(s);
  assert.throws(() => saveItem(transaction, { title: ' ', kind: 'task', category: 'mind', days: [], due: null }, START));
  assert.equal(JSON.stringify(s), saved);
});
test('task due date edits apply on the same day', () => {
  const s = setup(); saveItem(s, { title: 'Task', kind: 'task', category: 'mind', days: [], due: '2027-01-12' }, START);
  const item = s.items[1]; saveItem(s, { id: item.id, title: 'Renamed', kind: 'task', category: 'body', days: [], due: '2027-01-20' }, START + HOUR);
  assert.equal(dueAt(item, '2027-01-12'), '2027-01-20'); assert.equal(dueAt(item, '2027-01-13'), '2027-01-20');
  assert.equal(item.title, 'Renamed');
  assert.equal(dueAt(parseBackup(JSON.stringify(s)).items[1], '2027-01-12'), '2027-01-20');
});
test('import rejects category histories without temporal coverage before replacement', () => {
  const s = setup(); s.categories[0].versions[0].from = '2027-01-13';
  assert.throws(() => parseBackup(JSON.stringify(s)), /Invalid backup/);
  const other = setup(); other.plans[0].entries[0].category = 'body'; other.categories[1].versions[0].from = '2027-01-13';
  assert.throws(() => parseBackup(JSON.stringify(other)), /Invalid backup/);
});
