import { test } from 'node:test';
import assert from 'node:assert/strict';
import { complete, deleteItem, emptyState, replay, saveItem, startRun, touch, undo, upgradeRules, dayStart } from '../src/domain/model';
import { parseBackup } from '../src/data/validate';
import { CompetitiveService } from '../server/service';
import { AccountService } from '../server/accounts';
import { automaticLossPercent } from '../src/domain/auto-loss';

const START = Date.parse('2026-10-21T00:00:00Z'), DAY = 86400000;
function setup(zone = 'UTC', start = START) {
  const state = emptyState(); state.zone = zone;
  for (let i = 0; i < 6; i++) saveItem(state, { title: `Habit ${i}`, kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 5 }, start);
  startRun(state, start); delete state.runs[0].daily!.curveFrom; return state;
}
const price = (state: ReturnType<typeof setup>, at: number) => replay(state, at)[state.runs[0].id].value;
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

test('future tasks affect loss from their due date, including when catching up offline', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Future ${i}`, kind: 'task', category: 'mind', days: [], due: '2026-10-28', reward: 20 }, START);
  startRun(state, START);
  touch(state, START + 8 * DAY);
  const dueBase = 100 * .95 ** 7;
  close(price(state, START + 7 * DAY), dueBase);
  close(price(state, START + 8 * DAY), dueBase * (1 - automaticLossPercent(60) / 100));
});

test('completing a future task early earns its full reward without raising daily loss', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Future ${i}`, kind: 'task', category: 'mind', days: [], due: '2026-10-28', reward: 20 }, START);
  startRun(state, START);
  for (const item of state.items) complete(state, item.id, START + DAY / 2);
  close(price(state, START + DAY), 155);
  close(price(state, START + 8 * DAY), 155 * .95 ** 7);
});

test('replay removes future task rewards from saved legacy budgets', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Future ${i}`, kind: 'task', category: 'mind', days: [], due: '2026-10-28', reward: 20 }, START);
  startRun(state, START);
  state.runs[0].daily!.days[0].revisions = [{ at: START, rewards: state.items.map(item => ({ item: item.id, percent: 20 })) }];
  const restored = parseBackup(JSON.stringify(state));
  close(price(restored, START + DAY), 95);
});

test('moving tasks to a future date preserves loss already applied earlier that day', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Due today ${i}`, kind: 'task', category: 'mind', days: [], due: '2026-10-21', reward: 20 }, START);
  startRun(state, START);
  const noon = START + DAY / 2, before = price(state, noon);
  for (const item of state.items) saveItem(state, { id: item.id, title: item.title, kind: 'task', category: 'mind', days: [], due: '2026-10-28', reward: 20 }, noon);
  close(price(state, noon), before);
  close(price(state, START + DAY), 95);
});

test('legacy daily budget delivers +15% for full completion and -15% for no completion, regardless of timing', () => {
  for (const offset of [0, DAY / 2, DAY - 1]) {
    const state = setup();
    for (const item of state.items) complete(state, item.id, START + offset);
    close(price(state, START + DAY), 115);
    for (const gain of Object.values(replay(state, START + DAY)[state.runs[0].id].gains)) close(gain, 5);
    undo(state, state.completions[0].id, START + offset);
    close(price(state, START + DAY), 110);
  }
  close(price(setup(), START + DAY), 85);
});

test('empty days lose 5%; completing low-reward plans offsets the floor without inventing rewards', () => {
  const empty = emptyState(); empty.zone = 'UTC'; startRun(empty, START);
  close(price(empty, START + DAY), 95);

  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'One habit', kind: 'habit', category: 'mind', days: [3], due: null, reward: 5 }, START);
  startRun(state, START); close(price(state, START + DAY), 95);
  complete(state, state.items[0].id, START); close(price(state, START + DAY), 100);

  const fifteen = emptyState(); fifteen.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(fifteen, { title: `Habit ${i}`, kind: 'habit', category: 'mind', days: [3], due: null, reward: 5 }, START);
  startRun(fifteen, START);
  for (const item of fifteen.items) complete(fifteen, item.id, START);
  close(price(fifteen, START + DAY), 110);
});

test('random movements include rises and falls, repeat exactly, and settle to the budget', () => {
  const state = setup(), run = state.runs[0];
  run.id = 'stock-swings';
  const result = replay(state, START + DAY)[run.id];
  const changes = result.points.slice(1).map((p, i) => p.value - result.points[i].value);
  assert.ok(changes.some(v => v > 0)); assert.ok(changes.some(v => v < 0));
  assert.deepEqual(replay(structuredClone(state), START + DAY)[run.id], result);
  close(result.value, 85);
});

test('late additions change only remaining loss; completed and missed additions have the agreed outcome', () => {
  const state = setup(), noon = START + DAY / 2;
  const prefix = replay(state, noon)[state.runs[0].id];
  saveItem(state, { title: 'Extra task', kind: 'task', category: 'mind', days: [], due: null, reward: 12 }, noon);
  assert.deepEqual(replay(state, noon)[state.runs[0].id], prefix);
  close(price(state, START + DAY), 73);
  for (const item of state.items) complete(state, item.id, noon);
  close(price(state, START + DAY), 115);
});

test('edits and deletion reverse unearned budgets without erasing earned rewards or previous points', () => {
  const state = setup(), noon = START + DAY / 2;
  saveItem(state, { title: 'Extra', kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, noon);
  const extra = state.items.at(-1)!;
  saveItem(state, { id: extra.id, title: 'Extra', kind: 'task', category: 'mind', days: [], due: null, reward: 5 }, noon + 1000);
  close(price(state, START + DAY), 80);
  const before = price(state, noon + 2000);
  deleteItem(state, extra.id, noon + 2000);
  close(price(state, noon + 2000), before); close(price(state, START + DAY), 85);
  complete(state, state.items[0].id, noon + 3000);
  deleteItem(state, state.items[0].id, noon + 4000);
  close(price(state, START + DAY), 90);
  assert.deepEqual(replay(parseBackup(JSON.stringify(state)), START + DAY), replay(state, START + DAY));
});

test('midnight resets the baseline and offline catch-up matches daily visits', () => {
  const online = setup(), offline = structuredClone(online);
  for (let day = 1; day <= 4; day++) touch(online, START + DAY * day);
  touch(offline, START + DAY * 4);
  close(price(offline, offline.lastSeen), 100 * .85 ** 4);
  assert.deepEqual(replay(offline, offline.lastSeen), replay(online, online.lastSeen));
  const state = setup();
  for (const item of state.items) complete(state, item.id, START);
  for (const item of state.items) complete(state, item.id, START + DAY);
  close(price(state, START + DAY * 2), 100 * 1.15 ** 2);
});

test('tasks completed yesterday disappear from the next budget; low-potential and rest days lose 5%', () => {
  const state = emptyState(); state.zone = 'UTC';
  saveItem(state, { title: 'Once', kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, START);
  startRun(state, START); complete(state, state.items[0].id, START);
  close(price(state, START + DAY), 115);
  close(price(state, START + DAY * 2), 115 * .95);
  const low = emptyState(); low.zone = 'UTC';
  saveItem(low, { title: 'Small', kind: 'habit', category: 'mind', days: [3], due: null, reward: 5 }, START);
  startRun(low, START); complete(low, low.items[0].id, START);
  close(price(low, START + DAY * 2), 95);
});

test('daily settlement follows local midnight through 23-hour and 25-hour DST days', () => {
  for (const [date, next, hours] of [['2026-03-29', '2026-03-30', 23], ['2026-10-25', '2026-10-26', 25]] as const) {
    const start = dayStart(date, 'Europe/Berlin');
    const end = dayStart(next, 'Europe/Berlin');
    assert.equal((end - start) / 3600000, hours);
    const state = setup('Europe/Berlin', start);
    close(price(state, end), 85);
    for (const item of state.items) complete(state, item.id, start + 1000);
    close(price(state, end), 115);
  }
});

test('Quit and competition rewards do not increase automatic loss', () => {
  const state = setup();
  for (const item of state.items) complete(state, item.id, START);
  state.runs[0].effects = [{ id: 'win', at: START, factor: 1.3 }];
  saveItem(state, { title: 'Quit', kind: 'quit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 40, penalty: 5, quitDays: 7 }, START);
  complete(state, state.items.at(-1)!.id, START);
  // Effects at the same timestamp follow completion order in replay.
  close(price(state, START + DAY), 130 * .95 * 1.3 - 15);
});

test('legacy upgrades preserve values, historical gains and timestamp collisions', () => {
  const state = setup(), run = state.runs[0]; run.rules.version = 3; delete run.daily;
  complete(state, state.items[0].id, START);
  const old = replay(state, START)[run.id];
  upgradeRules(state, START);
  assert.deepEqual(replay(state, START)[run.id], old);
  const saved = JSON.stringify(state); upgradeRules(state, START); assert.equal(JSON.stringify(state), saved);
  assert.deepEqual(replay(parseBackup(saved), START), replay(state, START));
  const bad = JSON.parse(saved); bad.runs[0].daily.days[0].base = -1;
  assert.throws(() => parseBackup(JSON.stringify(bad)), /Invalid backup/);
});

test('private daily plans synchronize to server and active rounds without changing their baselines', async () => {
  let now = START;
  const service = new CompetitiveService(':memory:', () => now), accounts = new AccountService(service);
  try {
    const a = await accounts.register({ username: 'daily_a', password: 'test-password' });
    const b = await accounts.register({ username: 'daily_b', password: 'test-password' });
    const state = setup(), run = state.runs[0];
    accounts.save(a.user.id, { revision: 0, state });
    service.link(a.user.id, { run: run.id, zone: 'UTC', value: 100, completed: [] });
    service.link(b.user.id, { run: 'other', zone: 'UTC', value: 100, completed: [] });
    service.command(a.user.id, '/create', { requestId: 'create', name: 'Daily', duration: 1 });
    const round = service.current(a.user.id)!;
    service.command(b.user.id, '/join', { requestId: 'join', code: round.code });
    service.command(a.user.id, '/start', { requestId: 'start', community: round.id });
    now += DAY / 2;
    saveItem(state, { title: 'Private task', kind: 'task', category: 'mind', days: [], due: null, reward: 12 }, now);
    accounts.save(a.user.id, { revision: 1, state });
    now = START + DAY - 1;
    const snapshot = service.snapshot(a.user.id);
    close(snapshot.personalValue!, price(state, now));
    close(snapshot.community!.players.find(p => p.id === a.user.id)!.value, price(state, now));
    assert.equal(service.round(round.id).members[0].baseline, 100);
    assert.ok(!JSON.stringify(snapshot.community).includes('Private task'));
  } finally { service.db.close(); }
});

test('linking during the day preserves earlier completions without paying them twice', async () => {
  let now = START;
  const service = new CompetitiveService(':memory:', () => now), accounts = new AccountService(service);
  try {
    const account = await accounts.register({ username: 'daily_midday', password: 'test-password' });
    const state = setup(), run = state.runs[0];
    complete(state, state.items[0].id, START + 1000);
    now += DAY / 2; touch(state, now);
    accounts.save(account.user.id, { revision: 0, state });
    service.link(account.user.id, { run: run.id, zone: 'UTC', value: price(state, now), completed: [{ id: state.completions[0].id, item: state.items[0].id, kind: 'habit', date: '2026-10-21' }] });
    now = START + DAY;
    const personal = service.personal(account.user.id).state;
    touch(personal, now, false);
    close(replay(personal, now)[run.id].value, price(state, now));
  } finally { service.db.close(); }
});

test('actions completed before a run starts cannot create an unearnable loss budget', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 4; i++) {
    saveItem(state, { title: `Already done ${i}`, kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, START);
    complete(state, state.items.at(-1)!.id, START);
  }
  startRun(state, START + 1000);
  close(price(state, START + DAY), 95);
});


test('past corrections recalculate subsequent daily capital and rewards', () => {
  const state = setup();
  for (const item of state.items) complete(state, item.id, START);
  touch(state, START + DAY);
  close(state.runs[0].daily!.days[1].base, 115);
  undo(state, state.completions[0].id, START + DAY);
  close(price(state, START + DAY), 110);
  const completion = complete(state, state.items[0].id, START + DAY)!;
  close(replay(state, START + DAY)[state.runs[0].id].gains[completion.id], 5.5);
  close(price(state, START + DAY * 2), 110 * .9);
  const restored = parseBackup(JSON.stringify(state));
  assert.deepEqual(replay(restored, START + DAY * 2), replay(state, START + DAY * 2));
});


test('backdated task completion and undo correct later stored reward opportunities', () => {
  const setupTasks = () => {
    const state = emptyState(); state.zone = 'UTC';
    for (let i = 0; i < 3; i++) saveItem(state, { title: `Task ${i}`, kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, START);
    startRun(state, START); return state;
  };
  const ordinary = setupTasks();
  complete(ordinary, ordinary.items[0].id, START + DAY - 1);
  touch(ordinary, START + DAY);
  const backdated = setupTasks();
  touch(backdated, START + DAY);
  complete(backdated, backdated.items[0].id, START + DAY, '2026-10-21');
  close(price(backdated, backdated.lastSeen), price(ordinary, ordinary.lastSeen));
  undo(ordinary, ordinary.completions[0].id, ordinary.lastSeen);
  undo(backdated, backdated.completions[0].id, backdated.lastSeen);
  const neverCompleted = setupTasks(); touch(neverCompleted, ordinary.lastSeen);
  close(price(ordinary, ordinary.lastSeen), price(neverCompleted, neverCompleted.lastSeen));
  close(price(backdated, backdated.lastSeen), price(neverCompleted, neverCompleted.lastSeen));
});

test('linking on a later day keeps the midnight budget rather than the midday balance', async () => {
  let now = START;
  const service = new CompetitiveService(':memory:', () => now), accounts = new AccountService(service);
  try {
    const account = await accounts.register({ username: 'later_day_link', password: 'test-password' });
    const state = setup(), run = state.runs[0];
    for (const item of state.items) complete(state, item.id, START);
    now = START + DAY * 1.5; touch(state, now);
    accounts.save(account.user.id, { revision: 0, state });
    service.link(account.user.id, { run: run.id, zone: 'UTC', value: price(state, now), completed: [] });
    now = START + DAY * 2;
    close(service.snapshot(account.user.id).personalValue!, price(state, now));
  } finally { service.db.close(); }
});


test('a completed task converted into a habit still contributes its new daily reward budget', () => {
  const state = emptyState(); state.zone = 'UTC';
  for (let i = 0; i < 3; i++) saveItem(state, { title: `Convert ${i}`, kind: 'task', category: 'mind', days: [], due: null, reward: 20 }, START);
  startRun(state, START); delete state.runs[0].daily!.curveFrom;
  for (const item of state.items) complete(state, item.id, START);
  for (const item of state.items) saveItem(state, { id: item.id, title: item.title, kind: 'habit', category: 'mind', days: [0,1,2,3,4,5,6], due: null, reward: 20 }, START + DAY);
  close(price(state, START + DAY * 2), 115 * .55);
});
