/** Display approximate durations using 365-day years and 30-day months. */
export function timeLeft(milliseconds: number): string {
  let hours = Math.max(0, Math.ceil(milliseconds / 3600000));
  const parts: string[] = [];
  for (const [unit, size] of [['year', 8760], ['month', 720], ['week', 168], ['day', 24], ['hour', 1]] as const) {
    const count = Math.floor(hours / size);
    hours %= size;
    if (count) parts.push(`${count} ${unit}${count === 1 ? '' : 's'}`);
  }
  return `${parts.join(', ') || '0 hours'} left`;
}
