/**
 * Formats a rating bucket as text, e.g. "6 ratings (60.0%)".
 *
 * - A total of 0 (or any non-finite/negative input) returns the count only,
 *   never "NaN%" or "Infinity%".
 * - A count above the total is clamped to 100%.
 * - Singular "rating" is used for a count of exactly 1.
 */
export function formatRatingShare(count: number, total: number): string {
  const safeCount = Number.isFinite(count) && count > 0 ? count : 0;
  const noun = safeCount === 1 ? 'rating' : 'ratings';
  const label = `${safeCount.toLocaleString('en-US')} ${noun}`;

  if (!Number.isFinite(total) || total <= 0) return label;

  const percentage = Math.min((safeCount / total) * 100, 100);
  return `${label} (${percentage.toFixed(1)}%)`;
}
