import { test } from 'node:test';
import assert from 'node:assert/strict';
import { communityChart, communityAxisLabel, communityPlayerColor, inspectCommunityChart, communityPercent, communityPrice, playerColors, playerLineStyle } from '../src/domain/community-chart';
import { chartCurvePoint, smoothChartPath, smoothChartPoints, timeTicks } from '../src/domain/chart-scale';
import type { Community } from '../src/domain/competitive';

test('inspection follows the visible smooth ramp instead of the raw vertical jump', () => {
  const points = [{ x: 0, y: 100, at: 0, value: 100 }, { x: 70, y: 100, at: 70, value: 100 }, { x: 70, y: 20, at: 70, value: 120 }, { x: 100, y: 30, at: 100, value: 118 }];
  const anchors = smoothChartPoints(points), path = smoothChartPath(points);
  assert.ok(!path.includes('L'));
  assert.ok(path.endsWith('100,30'));
  assert.ok(path.startsWith('M0,100'));
  const midpoint = chartCurvePoint(anchors, 48);
  assert.equal(midpoint.x, 48);
  assert.equal(midpoint.y, 60);
  assert.equal(midpoint.value, 110);
  assert.equal(midpoint.at, 48);
  assert.equal(chartCurvePoint(anchors, -10), anchors[0]);
  assert.equal(chartCurvePoint(anchors, 200), anchors.at(-1));
  assert.deepEqual(smoothChartPoints(anchors), anchors);
  assert.equal(points[1].y, 100);
});

test('community chart fits every player, including departed players, with unique colors and three repeating line styles', () => {
  const community: Community = { id: 'round', name: 'Round', code: 'TEST', creator: '0', duration: 10, status: 'active', startsAt: 1000, endsAt: null,
    players: Array.from({ length: 20 }, (_, index) => ({ id: String(index), name: `Player ${index}`, left: index === 19, value: 100, index: 100, progress: 0, rank: index + 1, styleIndex: index,
      points: [{ at: 1000, value: 100, index: 100 }, { at: 2000, value: index * 100, index: index * 100 }, { at: 3000, value: 100, index: 100 }] })),
  };
  const chart = communityChart(community, 280)!;
  assert.equal(chart.series.length, 20);
  for (const player of chart.series) assert.ok(Math.abs(player.mapped.at(-1)!.x - 280 * .9) < 1e-9);
  assert.equal(new Set(community.players.map(player => playerColors[player.styleIndex])).size, 20);
  assert.equal(new Set(community.players.map(player => playerLineStyle(player.styleIndex))).size, 5);
  assert.equal(playerLineStyle(0), playerLineStyle(5));
  for (const player of chart.series) {
    assert.ok(player.path.includes('C'));
    for (const point of player.mapped) {
      assert.ok(point.x >= chart.left && point.x <= chart.right);
      assert.ok(point.y >= chart.top && point.y <= chart.bottom);
    }
  }
  assert.equal(communityChart({ ...community, players: [] }, 280), null);
  const single = communityChart({ ...community, players: [{ ...community.players[0], points: [community.players[0].points[0]] }] }, 280)!;
  assert.ok(Number.isFinite(single.series[0].mapped[0].x));
  assert.deepEqual(single.ticks, [-2, 0, 2]);
  assert.equal(single.series[0].mapped[0].y, (single.top + single.bottom) / 2);
  assert.equal(communityPercent(0), '0%');
  assert.equal(communityPercent(-0.001), '0%');
  assert.equal(communityPercent(12.3), '+12.3%');
  assert.equal(communityPercent(-12.3), '-12.3%');
  const loss = communityChart({ ...community, players: [{ ...community.players[0], points: [{ at: 1000, value: 100, index: 100 }, { at: 2000, value: 0, index: 0 }] }] }, 280)!;
  assert.ok(loss.min < -100 && loss.max > 0);
  assert.ok(loss.series[0].mapped[1].y < loss.bottom);
  assert.ok(loss.series[0].mapped[1].y > loss.series[0].mapped[0].y);
  community.players[0].points[1].index = 10000;
  assert.ok(communityChart(community, 280)!.max > chart.max);
});

test('community time labels show times, midnight dates and dates only over ten days', () => {
  const start = Date.parse('2026-10-20T21:00:00Z');
  const short = timeTicks(start, start + 6 * 3600000, 'UTC', 500);
  assert.ok(short.some(tick => tick.at === Date.parse('2026-10-21T00:00:00Z') && tick.label === new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', day: '2-digit', month: '2-digit' }).format(tick.at)));
  assert.ok(short.some(tick => tick.label.includes(':')));
  assert.ok(short.every(tick => tick.label !== '00:00'));
  const long = timeTicks(start, start + 10 * 86400000, 'Europe/Berlin', 280);
  assert.ok(long.length > 0);
  assert.ok(long.every(tick => !tick.label.includes(':')));
});

test('absolute chart uses actual prices, fits different starting balances and preserves growth data', () => {
  const community: Community = { id: 'prices', name: 'Prices', code: 'TEST', creator: 'small', duration: 1, status: 'active', startsAt: 1000, endsAt: null,
    players: [10, 1000].map((price, index) => ({ id: String(index), name: `Player ${index}`, left: false, styleIndex: index, rank: index + 1, value: price * 1.1, index: 110, progress: 10,
      points: [{ at: 1000, value: price, index: 100 }, { at: 2000, value: price * 1.1, index: 110 }] })),
  };
  const before = JSON.stringify(community);
  const growth = communityChart(community, 280)!;
  const prices = communityChart(community, 280, true)!;
  assert.equal(growth.series[0].mapped[0].y, growth.series[1].mapped[0].y);
  assert.ok(prices.series[0].mapped[0].y > prices.series[1].mapped[0].y);
  for (const player of prices.series) for (const point of player.mapped) {
    assert.ok(point.y >= prices.top && point.y <= prices.bottom);
    assert.ok(point.x >= prices.left && point.x <= prices.right);
  }
  assert.equal(prices.series.length, growth.series.length);
  assert.equal(prices.start, growth.start);
  assert.equal(prices.end, growth.end);
  assert.equal(communityPrice(1200), '$1.2K');
  assert.equal(communityPrice(0), '$0');
  assert.equal(JSON.stringify(community), before);
  assert.deepEqual(communityChart(community, 280, false), growth);
});

test('inspection selects the nearest five curves and lists their displayed amounts highest first', () => {
  const community: Community = { id: 'crowded', name: 'Crowded', code: 'TEST', creator: '0', duration: 1, status: 'active', startsAt: 0, endsAt: null,
    players: Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: `Player ${i}`, left: false, styleIndex: i, rank: i + 1, value: 100 + i * 10, index: 100 + i * 10, progress: i * 10,
      points: [{ at: 0, value: 100 + i * 10, index: 100 + i * 10 }, { at: 60000, value: 100 + i * 10, index: 100 + i * 10 }] })),
  };
  for (const absolute of [false, true]) {
    const chart = communityChart(community, 320, absolute)!;
    const x = 200;
    const high = inspectCommunityChart(chart, x, chart.top);
    const low = inspectCommunityChart(chart, x, chart.bottom);
    assert.equal(high.length, 5);
    assert.deepEqual(high.map(player => player.id), ['11', '10', '9', '8', '7']);
    assert.deepEqual(low.map(player => player.id), ['4', '3', '2', '1', '0']);
    assert.ok(high.every(player => player.point.x === x));
    assert.equal(inspectCommunityChart({ ...chart, series: chart.series.slice(0, 2) }, x, 100).length, 2);
  }
});


test('small starting changes and tied prices keep distinct whole-number axis labels', () => {
  const community: Community = { id: 'start', name: 'Start', code: 'TEST', creator: 'you', duration: 1, status: 'active', startsAt: 1000, endsAt: 86401000,
    players: ['you', 'other'].map((id, styleIndex) => ({ id, name: id, left: false, value: 99.999, index: 99.999, progress: -.001, rank: 1, styleIndex,
      points: [{ at: 1000, value: 100, index: 100 }, { at: 2000, value: 99.999, index: 99.999 }] })),
  };
  for (const absolute of [false, true]) {
    const chart = communityChart(community, 280, absolute)!;
    assert.equal(new Set(chart.ticks.map(tick => communityAxisLabel(tick, absolute))).size, 3);
    assert.ok(chart.series.every(player => player.mapped.every(point => point.y > chart.top && point.y < chart.bottom)));
  }
  const you = community.players[0], other = community.players[1];
  assert.equal(communityPlayerColor(community, you, 'you', '#blue', true), '#blue');
  community.status = 'finished';
  assert.equal(communityPlayerColor(community, you, 'you', '#blue', true), '#C1DEFF');
  assert.equal(communityPlayerColor(community, other, 'you', '#blue', true), playerColors[other.styleIndex]);
  assert.notEqual(communityPlayerColor(community, other, 'you', '#blue', false), '#21569C');
  assert.equal(communityPlayerColor(community, you, 'you', '#blue', false), '#21569C');
  assert.equal(communityPlayerColor(community, { ...you, left: true, rank: 2 }, 'you', '#blue', true), '#blue');
});


test('all twenty finished chart lines stay distinct even when every player ties for first', () => {
  const players = Array.from({ length: 20 }, (_, styleIndex) => ({ id: String(styleIndex), name: String(styleIndex), left: false, rank: 1, styleIndex, value: 100, index: 100, progress: 0, points: [] }));
  const community: Community = { id: 'tie', name: 'Tie', code: 'TEST', creator: '0', duration: 1, status: 'finished', startsAt: 0, endsAt: 1000, players };
  for (const local of players) for (const isDark of [true, false]) {
    const colors = players.map(player => communityPlayerColor(community, player, local.id, '#2C89FF', isDark));
    assert.equal(new Set(colors).size, 20);
    assert.equal(colors[local.styleIndex], isDark ? '#C1DEFF' : '#21569C');
  }
});
