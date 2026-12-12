// Best-effort limits kept in the function's memory. Vercel may run several copies and restart them,
// so these are a speed bump, not an exact count (SPEC.md §7). Google's own free-tier 429 is the hard stop,
// and with no billing linked it can never cost money.
const windows = new Map(); // key -> [timestamps]

export function hit(key, { limit, windowMs, now = Date.now() }) {
  const arr = (windows.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    windows.set(key, arr);
    return { ok: false, retryAfterSec: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  windows.set(key, arr);
  if (windows.size > 5000) windows.delete(windows.keys().next().value); // keep memory bounded
  return { ok: true };
}

export const resetLimits = () => windows.clear();
