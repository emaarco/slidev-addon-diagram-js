// Slow at the start and the end, fastest halfway; `progress` and the result run from 0 to 1.
export function easeInOutCubic(progress: number): number {
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2
}
