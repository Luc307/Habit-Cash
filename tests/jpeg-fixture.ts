import { readFileSync } from 'node:fs';

export function jpegFixture(seed = 0) {
  const bytes = readFileSync('tests/fixtures/evidence.jpg');
  // Change a valid quantization coefficient to provide distinct, decodable JPEGs.
  bytes[7] = 1 + seed % 254;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}
