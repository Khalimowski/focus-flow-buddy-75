# Weekly To-do Reminder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Once a week, on a weekday + time chosen in Settings, an Android notification tells the user how many open items sit on the to-do list, with up to 3 titles.

**Architecture:** Pure logic (next occurrence, notification text) in a dependency-free module tested with `node --test` (Node 24 strips TS types natively). `refreshWeeklyTodoPrompt()` in `native.ts` re-arms one fixed-id one-shot notification from storage, same pattern as `refreshEndOfDayPrompt`. Three new device-local fields in the `focus-flow-settings` zustand store; UI block in Settings under the end-of-day block.

**Tech Stack:** TypeScript, React, zustand, @capacitor/local-notifications, node:test.

**Spec:** `docs/superpowers/specs/2026-12-09-weekly-todo-reminder-design.md`

## Global Constraints

- Defaults: `todoWeekly: true`, `todoWeeklyDay: 0` (JS numbering, 0 = Sunday), `todoWeeklyTime: "18:00"`.
- Notification id `hashId("todo:weekly")`, `extra: { type: "todo-weekly" }`. `reconcileNotifications` ignores unknown types — keep it that way.
- No notification when no open to-do items or feature off (cancel instead).
- Every `t()` key exists in both `en` and `pl` (tsc enforces).
- Native code guarded by `isNative()`; web no-op.
- Version: `versionCode 91`, `versionName "1.14.13"`, `APP_VERSION = "1.14.13"`. **Not 90/1.14.12** — those are already taken by `Khalimowski/UX-and-UI-Review`, uploaded to Play. `version.json` NOT touched.
- One logical change per commit.

## Review Focus

1. Chosen weekday is today and the time has already passed → next week, not now (test in Task 1).
2. DST week (EU 2027-03-28) → still fires at 18:00 local (test in Task 1).
3. Polish plural for 12–14 ("12 rzeczy czeka", not "czekają") and 22 ("czekają") (test in Task 1).
4. Very long titles making the body unreadable → each title truncated to 40 chars + "…" (test in Task 1).
5. Ticking the last item done → pending notification cancelled (manual check in Task 2 via code path: save listener → refresh → cancel).

---

### Task 1: Pure logic module

**Files:**
- Create: `src/lib/weeklyTodo.ts`
- Create: `src/lib/weeklyTodo.test.ts`
- Modify: `package.json` (script `"test:unit": "node --test \"src/lib/*.test.ts\""`)

**Interfaces:**
- Produces:
  - `nextWeeklyAt(now: Date, weekday: number, time: string): Date` — next local date with `getDay() === weekday` at `time` ("HH:mm", malformed parts → 0), strictly after `now`.
  - `weeklyTodoText(openTitles: string[], lang: "en" | "pl"): { title: string; body: string } | null` — `null` for an empty list.
- Module has **no imports** (Node runs it directly; no `@/` aliases).

- [ ] **Step 0:** This worktree has no `node_modules` — run `bun install --frozen-lockfile` first (lockfile must stay unchanged; `@types/node` is already a devDependency, so `node:test` imports type-check).
- [ ] **Step 1: Write failing tests** (`import { test } from "node:test"; import assert from "node:assert/strict"; import { … } from "./weeklyTodo.ts";`)
  - `nextWeeklyAt(new Date(2026,11,9,10,0), 0, "18:00")` → `new Date(2026,11,13,18,0)`
  - `nextWeeklyAt(new Date(2026,11,13,10,0), 0, "18:00")` → `new Date(2026,11,13,18,0)`
  - `nextWeeklyAt(new Date(2026,11,13,18,0), 0, "18:00")` → `new Date(2026,11,20,18,0)`
  - `nextWeeklyAt(new Date(2027,2,24,10,0), 0, "18:00")` → `getDate() === 28 && getHours() === 18`
  - `weeklyTodoText([], "en")` → `null`
  - en, 1 title `["Buy milk"]` → `{ title: "To-do list: 1 item waiting", body: "Buy milk" }`
  - en, 4 titles `a,b,c,d` → title `"To-do list: 4 items waiting"`, body `"a, b, c, …"`
  - pl titles for counts → 1: `"Lista to-do: 1 rzecz czeka"`, 3: `"Lista to-do: 3 rzeczy czekają"`, 5: `"… 5 rzeczy czeka"`, 12: `"… 12 rzeczy czeka"`, 22: `"… 22 rzeczy czekają"`
  - a 60-char title → body is its first 40 chars + `"…"`

- [ ] **Step 2:** Run `npm run test:unit` — expect FAIL (module missing).
- [ ] **Step 3:** Implement. Use `setDate` arithmetic on a local `Date` (not ms offsets) so DST holds. Polish: `n===1` → "rzecz czeka"; `n%10∈2..4 && n%100∉12..14` → "rzeczy czekają"; else "rzeczy czeka".
- [ ] **Step 4:** Run `npm run test:unit` — expect all PASS.
- [ ] **Step 5:** Commit `feat(todo): weekly reminder scheduling and copy logic`.

### Task 2: Settings fields + native scheduling

**Files:**
- Modify: `src/lib/i18n.ts` (state type, defaults, setters — next to `eodReview`/`eodTime`)
- Modify: `src/lib/native.ts`

**Interfaces:**
- Consumes: `nextWeeklyAt`, `weeklyTodoText` from Task 1.
- Produces:
  - store: `todoWeekly: boolean; todoWeeklyDay: number; todoWeeklyTime: string; setTodoWeekly(b: boolean); setTodoWeeklyDay(d: number); setTodoWeeklyTime(t: string)`
  - `export async function refreshWeeklyTodoPrompt(): Promise<void>` in `native.ts`.

- [ ] **Step 1:** Add the store fields/setters with the Global Constraints defaults. No persist version bump (new keys merge from defaults).
- [ ] **Step 2:** Implement `refreshWeeklyTodoPrompt`: `if (!isNative()) return`; off → cancel; read `loadJSON<{title:string;done:boolean}[]>(STORAGE_KEYS.todo, [])`, open titles in stored order; `weeklyTodoText` null → cancel; else `ensureChannel()` and schedule `{ id, title, body, schedule: { at, allowWhileIdle: true }, channelId: currentChannelId(), smallIcon: "ic_stat_icon", sound: "boink", extra: { type: "todo-weekly" } }`. Wrap in try/catch → `console.warn`.
- [ ] **Step 3:** Wire triggers: (a) end of `reconcileNotifications()` (covers boot, resume, sync pulls); (b) in `initNative()` `registerSaveListener((key) => { if (key === STORAGE_KEYS.todo) void refreshWeeklyTodoPrompt(); })`; (c) in `applyVibrationSetting` after `refreshEndOfDayPrompt()`.
- [ ] **Step 4:** Run `npx tsc --noEmit` and `npm run lint` — expect no new errors; `npm run test:unit` still PASS.
- [ ] **Step 5:** Commit `feat(todo): schedule weekly to-do reminder notification`.

### Task 3: Settings UI

**Files:**
- Modify: `src/components/Settings.tsx` (block after the end-of-day block)
- Modify: `src/lib/i18n.ts` (keys in `en` and `pl`)

**Interfaces:**
- Consumes: store fields/setters and `refreshWeeklyTodoPrompt` from Task 2.

- [ ] **Step 1:** Add i18n keys: `todo_weekly_setting` ("Weekly to-do reminder" / "Cotygodniowe przypomnienie o to-do"), `todo_weekly_setting_desc` ("A nudge about what's waiting on your to-do list" / "Przypomnienie o tym, co czeka na liście to-do"), `todo_weekly_day_label` ("Day" / "Dzień"), `todo_weekly_time_label` ("Time" / "Godzina"). Weekday names via `date-fns` `format(…, "EEEE", { locale })` (pl locale when `language === "pl"`), not new keys.
- [ ] **Step 2:** UI: same layout as the eod block — icon `ListTodo`, `Switch id="todo-weekly"`; when on, a row with `Select` of 7 days ordered Monday→Sunday (values `"1".."6","0"`) and a row with `TimePicker id="todo-weekly-time"`. Each handler sets the store then `void refreshWeeklyTodoPrompt()`; the time handler ignores empty values like `handleEodTimeChange`.
- [ ] **Step 3:** Run `npx tsc --noEmit`, `npm run lint`, `npm run build` — expect success and `dist/client/index.html` present.
- [ ] **Step 4:** Commit `feat(settings): weekly to-do reminder day and time`.

### Task 4: Version bump + changelog

**Files:**
- Modify: `android/app/build.gradle` (`versionCode 91`, `versionName "1.14.13"`)
- Modify: `src/lib/changelog.ts` (`APP_VERSION = "1.14.13"`, new top entry)

- [ ] **Step 1:** Changelog entry 1.14.13 — en: "New in Settings: a weekly reminder about your to-do list. Pick the day and time, and once a week your phone tells you how many things are waiting there. If the list is empty, it stays quiet." pl: "Nowość w Ustawieniach: cotygodniowe przypomnienie o liście to-do. Wybierz dzień i godzinę, a raz w tygodniu telefon powie Ci, ile rzeczy na niej czeka. Gdy lista jest pusta, przypomnienie nie przyjdzie."
- [ ] **Step 2:** Run `npx tsc --noEmit` — expect clean.
- [ ] **Step 3:** Commit `chore(release): 1.14.13 (91) with weekly to-do reminder notes`.
