import { test } from 'node:test';
import assert from 'node:assert/strict';
import { communityChart, communityPercent, communityPrice, playerColors, playerLineStyle } from '../src/domain/community-chart';
import { smoothChartPath, timeTicks } from '../src/domain/chart-scale';
import type { Community } from '../src/domain/competitive';

test('inspectable curves retain recorded positions on both sides of a jump', () => {
  const points = [{ x: 0, y: 100 }, { x: 10, y: 100 }, { x: 10, y: 20 }, { x: 100, y: 30 }];
  const path = smoothChartPath(points, true);
  assert.match(path, /10,100\s*L10,20/);
  assert.ok(path.endsWith('100,30'));
  assert.ok(path.startsWith('M0,100'));
});

test('community chart fits every player, including departed players, with unique colors and three repeating line styles', () => {
  const community: Community = { id: 'round', name: 'Round', code: 'TEST', creator: '0', duration: 10, status: 'active', startsAt: 1000, endsAt: null,
    players: Array.from({ length: 20 }, (_, index) => ({ id: String(index), name: `Player ${index}`, left: index === 19, value: 100, index: 100, progress: 0, rank: index + 1, styleIndex: index,
      points: [{ at: 1000, value: 100, index: 100 }, { at: 2000, value: index * 100, index: index * 100 }, { at: 3000, value: 100, index: 100 }] })),
  };
  const chart = communityChart(community, 280)!;
  assert.equal(chart.series.length, 20);
  assert.equal(new Set(community.players.map(player => playerColors[player.styleIndex])).size, 20);
  assert.equal(new Set(community.players.map(player => playerLineStyle(player.styleIndex))).size, 3);
  assert.equal(playerLineStyle(0), playerLineStyle(3));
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
  assert.ok(short.some(tick => tick.label === '21/10'));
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
