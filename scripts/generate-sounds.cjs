// Original, deterministic PCM effects. Run: node scripts/generate-sounds.cjs
const fs = require('node:fs');
const path = require('node:path');
const rate = 22050;
const folder = path.join(__dirname, '../assets/sounds');
fs.mkdirSync(folder, { recursive: true });
function write(name, duration, sample) {
  const count = Math.ceil(rate * duration), buffer = Buffer.alloc(44 + count * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(count * 2, 40);
  let seed = 71;
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const t = i / rate, noise = seed / 2147483648 - 1;
    const edge = Math.min(1, t / .004, (duration - t) / .012);
    buffer.writeInt16LE(Math.round(Math.max(-.92, Math.min(.92, sample(t, noise) * edge)) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(folder, `${name}.wav`), buffer);
}
const sine = (frequency, t) => Math.sin(2 * Math.PI * frequency * t);
write('success', .28, t => (sine(660, t) * .28 + sine(990, t) * .2) * Math.exp(-t * 13));
write('error', .19, t => sine(185, t) * .4 * Math.exp(-t * 19));
let filtered = 0;
write('fall', 1.12, (t, n) => {
  filtered = filtered * .72 + n * .28;
  return (filtered * .85 + Math.sin(2 * Math.PI * (110 * t + 230 * t * t)) * .08) * Math.pow(t / 1.12, 1.8);
});
write('impact', .62, (t, n) => sine(48, t) * Math.exp(-t * 10) * .65 + sine(96, t) * Math.exp(-t * 18) * .12 + n * Math.exp(-t * 36) * .42);
