/**
 * Scores and counts always use Western digits (0-9) inside the Arabic UI, so
 * team scores read the same on every device regardless of its locale.
 */
const westernNumbers = new Intl.NumberFormat('en-US');

export function formatNumber(value: number): string {
  return westernNumbers.format(value);
}
