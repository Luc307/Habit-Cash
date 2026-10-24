import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarWeeks, shiftMonth } from '../src/domain/calendar';
import { addDays, emptyState, saveItem, touch, validDate, weekday } from '../src/domain/model';
import { AVAILABLE_CATEGORY_COLORS, CATEGORY_COLORS } from '../src/domain/categories';
import { parseBackup } from '../src/data/validate';

test('calendar handles leap years, Monday-first weeks and year transitions without DST shifts', () => {
  assert.equal(shiftMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2027-01-31', -1), '2026-12-01');
  for (const month of ['2024-02-01', '2026-02-01', '2026-03-01', '2026-10-01', '2026-12-01']) {
    const weeks = calendarWeeks(month), dates = weeks.flat();
    assert.equal(weekday(dates[0]), 1);
    assert.ok(weeks.every(week => week.length === 7));
    assert.ok(dates.every((date, index) => validDate(date) && (!index || date === addDays(dates[index - 1], 1))));
    assert.ok(dates.includes(month));
    assert.ok(dates.includes(addDays(shiftMonth(month, 1), -1)));
  }
  assert.ok(calendarWeeks('2024-02-01').flat().includes('2024-02-29'));
  assert.ok(!calendarWeeks('2026-02-01').flat().includes('2026-02-29'));
});

test('task calendar dates and both current and legacy objective colors survive saving and backup', () => {
  const clock = Date.parse('2026-10-23T12:00:00Z');
  for (const color of AVAILABLE_CATEGORY_COLORS) {
    const state = emptyState(); touch(state, clock);
    saveItem(state, { title: 'Calendar task', kind: 'task', category: 'mind', days: [], due: '2026-12-31', color }, clock);
    state.preferences.categoryColors = { intelligence: color };
    const restored = parseBackup(JSON.stringify(state));
    assert.equal(restored.items[0].versions[0].color, color);
    assert.equal(restored.items[0].due, '2026-12-31');
    assert.equal(restored.preferences.categoryColors?.intelligence, color);
    saveItem(state, { id: state.items[0].id, title: 'Calendar task', kind: 'task', category: 'mind', days: [], due: null, color }, clock);
    assert.equal(state.items[0].due, null);
  }
  assert.equal(new Set(CATEGORY_COLORS).size, 6);
});
