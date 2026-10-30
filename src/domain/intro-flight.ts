// One distance clock drives both the stroke and camera, including through shaking.
export const ENTRY = 360;
const fallStartSlope = .5;
const landingSlope = Math.tan(65 * Math.PI / 180);
export const groundY = 210 + 700 / 3 * (fallStartSlope + 2 * landingSlope);
const start = { x: 20, y: 320 };
const curves = [
  [500, 290, 1100, 190, 1500, 180],
  ...Array.from({ length: 10 }, (_, i) => {
    const x = 1500 + i * 100;
    const fromY = i === 0 ? 180 : 180 + (i % 2 ? -12 : 12);
    const toY = i === 9 ? 180 : 180 + (i % 2 ? 12 : -12);
    return [x + 34, fromY, x + 66, toY, x + 100, toY];
  }),
  // Leave the last wiggle horizontally, then share the descent's tangent.
  [2570, 180, 2640, 180, 2700, 210],
  // Curvature tapers to zero at impact after a steep, accelerating fall.
  [2700 + 700 / 3, 210 + 700 / 3 * fallStartSlope, 3400 - 700 / 3, groundY - 700 / 3 * landingSlope, 3400, groundY],
];
export const flightPath = `M${start.x} ${start.y} ${curves.map(curve => `C${curve.join(' ')}`).join(' ')}`;
export const flight = [{ ...start, length: 0 }];
let origin = start;
for (const [cx1, cy1, cx2, cy2, x, y] of curves) {
  for (let step = 1; step <= 32; step++) {
    const t = step / 32, u = 1 - t;
    const point = {
      x: u ** 3 * origin.x + 3 * u ** 2 * t * cx1 + 3 * u * t ** 2 * cx2 + t ** 3 * x,
      y: u ** 3 * origin.y + 3 * u ** 2 * t * cy1 + 3 * u * t ** 2 * cy2 + t ** 3 * y,
    };
    const previous = flight[flight.length - 1];
    flight.push({ ...point, length: previous.length + Math.hypot(point.x - previous.x, point.y - previous.y) });
  }
  origin = { x, y };
}
export const pathLength = flight[flight.length - 1].length;
const turnFraction = flight[12 * 32].length / pathLength;
export const TURN = ENTRY + 1150 + (turnFraction - .18) / .0004;
export const IMPACT = TURN + 300;
export const GROUND_REVEAL = IMPACT - 80;
// Match the incoming speed, then accelerate continuously instead of jumping.
const initialFallSpeed = .0004 * (IMPACT - TURN) / (1 - turnFraction);
export const fallProgress = (t: number) => initialFallSpeed * t + (1 - initialFallSpeed) * t ** 2;
const fallSteps = Array.from({ length: 24 }, (_, i) => (i + 1) / 24);
export const flightFractions = [0, .004, .02, .08, .18, turnFraction,
  ...fallSteps.map(t => turnFraction + (1 - turnFraction) * fallProgress(t))];
export const flightTimes = [ENTRY, ENTRY + 350, ENTRY + 650, ENTRY + 900, ENTRY + 1150, TURN,
  ...fallSteps.map(t => TURN + (IMPACT - TURN) * t)];
export function timeAtDistance(fraction: number) {
  const distance = Math.max(0, Math.min(1, fraction));
  const i = flightFractions.findIndex((_, index) => distance <= flightFractions[index + 1]);
  return flightTimes[i] + (flightTimes[i + 1] - flightTimes[i]) * (distance - flightFractions[i]) / (flightFractions[i + 1] - flightFractions[i]);
}
