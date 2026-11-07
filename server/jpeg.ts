import { ApiError } from './service';

// Structural validation bounds native decoder allocation without decoding on the
// API thread. Only 8-bit baseline/progressive grayscale/RGB JPEGs are accepted.
// Strip all application/comment segments so custom clients cannot retain EXIF,
// GPS, IPTC or arbitrary application metadata. This is not content moderation.
export function prepareJpeg(value: unknown, maxLength = 1_500_000, maxDimension = 1600): string {
  const invalid = () => new ApiError('This photo is not a valid JPEG with supported dimensions.');
  if (typeof value !== 'string' || value.length > maxLength || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) throw invalid();
  const encoded = value.slice('data:image/jpeg;base64,'.length), bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded || bytes.length < 100 || bytes[0] !== 255 || bytes[1] !== 216) throw invalid();
  const output: Buffer[] = [bytes.subarray(0, 2)];
  let position = 2, frame = false, scans = 0;
  while (position < bytes.length) {
    const start = position;
    if (bytes[position++] !== 255) throw invalid();
    while (bytes[position] === 255) position++;
    const marker = bytes[position++];
    if (marker === 217) {
      if (!frame || !scans || position !== bytes.length) throw invalid();
      output.push(Buffer.from([255,217]));
      return 'data:image/jpeg;base64,' + Buffer.concat(output).toString('base64');
    }
    if (marker === undefined || marker === 0 || marker === 216 || (marker >= 208 && marker <= 215) || position + 2 > bytes.length) throw invalid();
    const length = bytes.readUInt16BE(position), end = position + length;
    if (length < 2 || end > bytes.length) throw invalid();
    if (marker >= 192 && marker <= 207 && ![196,200,204].includes(marker)) {
      if (![192,194].includes(marker) || frame || length < 11) throw invalid();
      const height = bytes.readUInt16BE(position + 3), width = bytes.readUInt16BE(position + 5), components = bytes[position + 7];
      if (bytes[position + 2] !== 8 || ![1,3].includes(components) || length !== 8 + 3 * components || !height || !width || height > maxDimension || width > maxDimension) throw invalid();
      frame = true;
    }
    if (!(marker >= 224 && marker <= 239) && marker !== 254) output.push(bytes.subarray(start, end));
    position = end;
    if (marker === 218) {
      if (!frame || ++scans > 50 || length < 6) throw invalid();
      const scanStart = position;
      while (position < bytes.length) {
        if (bytes[position] !== 255) { position++; continue; }
        const nextMarker = position;
        while (bytes[position] === 255) position++;
        const code = bytes[position++];
        if (code === 0 || (code >= 208 && code <= 215)) continue;
        position = nextMarker; break;
      }
      output.push(bytes.subarray(scanStart, position));
    }
  }
  throw invalid();
}
