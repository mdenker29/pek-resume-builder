// Date helpers shared by all templates. A "date" is { month: 1-12 | null, year: number | null }.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DASH = ' – '; // en dash with spaces, as in the originals

const has = (d) => !!(d && d.year);

/** "May 2029", or "2029" when there is no month, or "" when empty. */
export function formatDate(d) {
  if (!has(d)) return '';
  return d.month ? `${MONTHS[d.month - 1]} ${d.year}` : String(d.year);
}

/** Compare two dates by month precision: negative if a < b. Missing month counts as January. */
export function compareDates(a, b) {
  return (a.year - b.year) * 12 + ((a.month || 1) - (b.month || 1));
}

export function todayAsDate(now = new Date()) {
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

/**
 * Formats an entry's dates.
 * style "full"    (templates B, C): "Jun 2026 – Jul 2026", "Jan 2020 – Present"
 * style "compact" (template A):     "Jun – Jul 2026", "Starting Jan 2027" for a future start
 */
export function formatDateRange(start, end, style = 'full', today = todayAsDate()) {
  const isPresent = end === 'present';
  if (!has(start)) return isPresent ? 'Present' : formatDate(end);

  if (style === 'compact' && compareDates(start, today) > 0 && (isPresent || !has(end))) {
    return `Starting ${formatDate(start)}`;
  }
  if (isPresent) return `${formatDate(start)}${DASH}Present`;
  if (!has(end)) return formatDate(start);
  if (start.year === end.year && start.month === end.month) return formatDate(start);
  if (style === 'compact' && start.year === end.year && start.month && end.month) {
    return `${MONTHS[start.month - 1]}${DASH}${MONTHS[end.month - 1]} ${end.year}`;
  }
  return `${formatDate(start)}${DASH}${formatDate(end)}`;
}

/**
 * Formats the graduation line.
 * style "expected" (A): "Expected May 2029" (or "May 2024" if already past)
 * style "range"    (B, C): "Aug 2025 – May 2029" (or just "May 2029" with no start date)
 */
export function formatGrad(edu, style, today = todayAsDate()) {
  const grad = { month: edu.gradMonth, year: edu.gradYear };
  const start = { month: edu.startMonth, year: edu.startYear };
  if (!has(grad)) return '';
  if (style === 'expected') {
    return compareDates(grad, today) > 0 ? `Expected ${formatDate(grad)}` : formatDate(grad);
  }
  return has(start) ? `${formatDate(start)}${DASH}${formatDate(grad)}` : formatDate(grad);
}
