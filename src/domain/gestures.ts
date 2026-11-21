/** Distance is in points; velocity is points per millisecond. */
export function shouldDismissSheet(distance: number, velocity: number, height: number) {
  return distance > Math.min(120, height * .18) || distance > 18 && velocity > .65;
}
