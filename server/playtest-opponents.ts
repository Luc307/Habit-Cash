import { createHash } from 'node:crypto';

const simulatedNames = ['Maya', 'Theo', 'Nora', 'Jules', 'Iris', 'Owen'];
export const simulatedPlayer = (user: string) => user.startsWith('simulation:');

export function simulationValue(seed: string, minimum: number, maximum: number) {
  return minimum + createHash('sha256').update(seed).digest().readUInt32LE() % (maximum - minimum + 1);
}

export function simulatedName(user: string) {
  const [, seed, slot] = user.split(':');
  const index = (simulationValue(seed, 0, simulatedNames.length - 1) + Number(slot)) % simulatedNames.length;
  return `${simulatedNames[index]} · Simulated`;
}
