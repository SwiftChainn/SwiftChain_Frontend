import { formatRatingShare } from '../ratingFormatters';

describe('formatRatingShare', () => {
  it.each([
    [6, 10, '6 ratings (60.0%)'],
    [1, 3, '1 rating (33.3%)'],
    [2, 3, '2 ratings (66.7%)'],
    [0, 10, '0 ratings (0.0%)'],
    [1, 1, '1 rating (100.0%)'],
    [10, 10, '10 ratings (100.0%)'],
    [12345, 20000, '12,345 ratings (61.7%)'],
  ])('formats %i of %i as "%s"', (count, total, expected) => {
    expect(formatRatingShare(count, total)).toBe(expected);
  });

  it.each([
    [0, 0, '0 ratings'],
    [5, 0, '5 ratings'],
    [1, 0, '1 rating'],
  ])('omits the percentage when the total is zero (%i of %i)', (count, total, expected) => {
    const result = formatRatingShare(count, total);
    expect(result).toBe(expected);
    expect(result).not.toMatch(/NaN|Infinity/);
  });

  it('never produces NaN or Infinity for invalid input', () => {
    expect(formatRatingShare(NaN, 10)).toBe('0 ratings (0.0%)');
    expect(formatRatingShare(-3, 10)).toBe('0 ratings (0.0%)');
    expect(formatRatingShare(3, NaN)).toBe('3 ratings');
    expect(formatRatingShare(3, Infinity)).toBe('3 ratings');
    expect(formatRatingShare(3, -5)).toBe('3 ratings');
  });

  it('clamps a count above the total to 100%', () => {
    expect(formatRatingShare(12, 10)).toBe('12 ratings (100.0%)');
  });
});
