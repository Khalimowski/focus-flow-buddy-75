// Weekly to-do reminder: the pure parts (when it fires, what it says), kept
// free of imports so `node --test` can run them without Capacitor or Vite.
// Scheduling itself is refreshWeeklyTodoPrompt in native.ts.

const MAX_TITLES = 3;
const MAX_TITLE_CHARS = 40;

/**
 * The next moment strictly after `now` that falls on `weekday` (JS numbering,
 * 0 = Sunday) at local `time` ("HH:mm"). Steps by calendar days rather than
 * milliseconds, so the hour survives a DST change.
 */
export function nextWeeklyAt(now: Date, weekday: number, time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const at = new Date(now);
  at.setHours(h || 0, m || 0, 0, 0);
  at.setDate(at.getDate() + ((weekday - at.getDay() + 7) % 7));
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 7);
  return at;
}

function polishCount(n: number): string {
  if (n === 1) return "1 rzecz czeka";
  const tens = n % 100;
  if (n % 10 >= 2 && n % 10 <= 4 && (tens < 12 || tens > 14)) return `${n} rzeczy czekają`;
  return `${n} rzeczy czeka`;
}

const clip = (s: string) => (s.length > MAX_TITLE_CHARS ? s.slice(0, MAX_TITLE_CHARS) + "…" : s);

/** Notification copy for the open to-do titles, or null when there is nothing to remind about. */
export function weeklyTodoText(
  openTitles: string[],
  lang: "en" | "pl",
): { title: string; body: string } | null {
  const n = openTitles.length;
  if (n === 0) return null;
  const title =
    lang === "pl"
      ? `Lista to-do: ${polishCount(n)}`
      : `To-do list: ${n} ${n === 1 ? "item" : "items"} waiting`;
  const shown = openTitles.slice(0, MAX_TITLES).map(clip);
  if (n > MAX_TITLES) shown.push("…");
  return { title, body: shown.join(", ") };
}
