import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENTRY, GROUND_REVEAL, IMPACT, TURN, fallProgress, flight, flightFractions, flightPath, flightTimes, groundY, pathLength, timeAtDistance } from '../src/domain/intro-flight';

test('intro blends out of the wiggle, accelerates into a steep fall, and reveals distant ground only at the end', () => {
  const speeds = flightFractions.slice(1).map((fraction, i) =>
    (fraction - flightFractions[i]) / (flightTimes[i + 1] - flightTimes[i]));
  assert.ok(speeds[0] < speeds[1] && speeds[1] < speeds[2] && speeds[2] < speeds[3]);
  assert.ok(Math.abs(speeds[3] - speeds[4]) < 1e-10);
  assert.ok(speeds[5] > speeds[4]);
  assert.equal(IMPACT - TURN, 300);
  assert.equal(IMPACT - GROUND_REVEAL, 80);
  assert.ok(groundY - flight[0].y > 1000, 'ground starts over 1000 scene units below the line');
  assert.ok(speeds.slice(5).every((speed, i) => speed > speeds[i + 4]), 'fall accelerates without a speed jump');
  const turnFraction = flightFractions[5];
  const delta = .00001;
  const startSpeed = (1 - turnFraction) * fallProgress(delta) / (delta * (IMPACT - TURN));
  assert.ok(Math.abs(startSpeed - speeds[4]) < 1e-7, 'fall begins at incoming speed');
  assert.equal(fallProgress(0), 0);
  assert.equal(fallProgress(1), 1);
  assert.equal(timeAtDistance(0), ENTRY);
  assert.equal(timeAtDistance(1), IMPACT);
  assert.ok(flight[32].y < flight[0].y);
  const shake = flight.slice(32, 11 * 32 + 1);
  assert.ok(shake.some((point, i) => i > 0 && point.y < shake[i - 1].y));
  assert.ok(shake.some((point, i) => i > 0 && point.y > shake[i - 1].y));
  const descent = flight.slice(12 * 32);
  const incoming = flight[12 * 32 - 1];
  assert.ok(incoming.y < descent[0].y);
  const bridge = flightPath.split('C').at(-2)!.split(' ').map(Number);
  assert.equal(bridge[1], shake.at(-1)!.y, 'bridge leaves the wiggle horizontally');
  const bridgeSlope = (bridge[5] - bridge[3]) / (bridge[4] - bridge[2]);
  const [cx1, cy1, cx2, cy2, endX, endY] = flightPath.split('C').at(-1)!.split(' ').map(Number);
  const degrees = (slope: number) => Math.atan(slope) * 180 / Math.PI;
  assert.ok(Math.abs((cy1 - descent[0].y) / (cx1 - descent[0].x) - bridgeSlope) < 1e-8, 'bridge and fall share a tangent');
  assert.ok(Math.abs(degrees((endY - cy2) / (endX - cx2)) - 65) < 1e-8);
  assert.ok(Math.abs(endY - 2 * cy2 + cy1) < 1e-8, 'curvature reaches zero at impact');
  const nearEnd = descent[24], next = descent[25];
  assert.ok(65 - degrees((next.y - nearEnd.y) / (next.x - nearEnd.x)) < 1.5);
  let previousSlope = -Infinity;
  for (let i = 1; i < descent.length; i++) {
    const slope = (descent[i].y - descent[i - 1].y) / (descent[i].x - descent[i - 1].x);
    assert.ok(slope > previousSlope);
    previousSlope = slope;
  }
  assert.equal(flight[flight.length - 1].y, groundY);
  assert.equal(flight[flight.length - 1].length, pathLength);
  assert.ok(flight.every((point, i) => Number.isFinite(timeAtDistance(point.length / pathLength))
    && (i === 0 || timeAtDistance(point.length / pathLength) > timeAtDistance(flight[i - 1].length / pathLength))));
});
