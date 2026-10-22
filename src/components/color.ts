/** Keep saved/custom colors legible on the current reading surface. */
export function readableColor(color: string, surface: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (values: number[]) => values.map(value => { const v = value / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const ground = luminance(rgb(surface));
  let values = rgb(color);
  for (let step = 0; step < 20; step++) {
    const ink = luminance(values);
    if ((Math.max(ink, ground) + .05) / (Math.min(ink, ground) + .05) >= 4.5) break;
    values = values.map(v => Math.round(ground > .5 ? v * .85 : v + (255 - v) * .15));
  }
  return '#' + values.map(v => v.toString(16).padStart(2, '0')).join('');
}
