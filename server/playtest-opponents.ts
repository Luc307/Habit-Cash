import { createHash } from 'node:crypto';
import { isSimulatedOpponent } from '../src/domain/competitive';

const simulatedNames = ['Maya', 'Theo', 'Nora', 'Jules', 'Iris', 'Owen'];
export { isSimulatedOpponent as simulatedPlayer };

export function simulationValue(seed: string, minimum: number, maximum: number) {
  return minimum + createHash('sha256').update(seed).digest().readUInt32LE() % (maximum - minimum + 1);
}

export function simulatedName(user: string) {
  const [, seed, slot] = user.split(':');
  const index = (simulationValue(seed, 0, simulatedNames.length - 1) + Number(slot)) % simulatedNames.length;
  return `${simulatedNames[index]} · Simulated`;
}

export function simulatedRankedMovements(user: string, starts: number, ends: number, now: number) {
  if (!isSimulatedOpponent(user)) return [];
  return Array.from({ length: simulationValue(user, 1, 4) }, (_, index) => {
    const seed = `${user}:${index}`;
    const at = starts + Math.floor((ends - starts) * simulationValue(seed, 18, 91) / 100);
    return { user, at, amount: simulationValue(seed + 'score', 2, 8) };
  }).filter(event => event.at <= now).sort((a, b) => a.at - b.at);
}
