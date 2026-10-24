/** Distance is in points; velocity is points per millisecond. */
export function shouldDismissSheet(distance: number, velocity: number, height: number) {
  return distance > Math.min(120, height * .18) || distance > 18 && velocity > .65;
}

export function boundedPageOffset(offset: number, width: number, count: number) {
  return Math.max(0, Math.min(Math.max(0, count - 1) * width, offset));
}

export function boundedPageIndex(offset: number, width: number, count: number) {
  return Math.round(boundedPageOffset(offset, width, count) / width);
}
