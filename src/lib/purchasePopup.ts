/**
 * Shared timing rules for the purchase popup (Admin → Purchase Popups).
 *
 * - Interval = intervalMinutes (0–60) + intervalSeconds (0–59).
 * - Total interval is never below 10 seconds — a 0s interval would spam popups.
 * - Display duration (how long one popup stays visible) is 3–30 seconds.
 * - Missing fields fall back to the defaults, so settings saved before these
 *   fields existed keep working with no DB migration.
 */

export const DEFAULT_INTERVAL_MINUTES = 5;
export const DEFAULT_INTERVAL_SECONDS = 0;
export const DEFAULT_DISPLAY_SECONDS = 8;
export const MIN_TOTAL_INTERVAL_SECONDS = 10;

export interface PopupTiming {
  intervalMinutes: number;
  intervalSeconds: number;
  displaySeconds: number;
}

/** Round to an integer, or fall back when the value is not a number at all. 0 stays 0. */
function num(v: unknown, fallback: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : fallback;
}

export function normalizePopupTiming(pp: {
  intervalMinutes?: unknown;
  intervalSeconds?: unknown;
  displaySeconds?: unknown;
}): PopupTiming {
  const minutes = Math.min(60, Math.max(0, num(pp.intervalMinutes, DEFAULT_INTERVAL_MINUTES)));
  let seconds = Math.min(59, Math.max(0, num(pp.intervalSeconds, DEFAULT_INTERVAL_SECONDS)));
  // Never let the total interval drop below 10s.
  if (minutes * 60 + seconds < MIN_TOTAL_INTERVAL_SECONDS) {
    seconds = MIN_TOTAL_INTERVAL_SECONDS - minutes * 60;
  }
  const displaySeconds = Math.min(30, Math.max(3, num(pp.displaySeconds, DEFAULT_DISPLAY_SECONDS)));
  return { intervalMinutes: minutes, intervalSeconds: seconds, displaySeconds };
}

/** Total gap between popups, in seconds. */
export function totalIntervalSeconds(t: PopupTiming): number {
  return Math.max(MIN_TOTAL_INTERVAL_SECONDS, t.intervalMinutes * 60 + t.intervalSeconds);
}
