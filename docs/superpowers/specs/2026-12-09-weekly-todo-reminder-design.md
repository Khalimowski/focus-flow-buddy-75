# Weekly to-do reminder — design (short)

## Intent
The to-do list (`SimpleToDo`, `ff.todo.v1`) has no dates, so items pile up and
get forgotten. Once a week, on a day the user picks in Settings, a notification
says how much is waiting there, so they go and act on it.

## Goals / non-goals / anti-goals
- **Goal:** one Android notification per week, on the chosen weekday and time,
  with the count of open to-do items and up to 3 of their titles.
- **Goal:** Settings: on/off switch, weekday picker, time picker.
- **Non-goal:** web notifications (all native notifications are Android-only;
  on web the setting does nothing, same as the end-of-day reminder).
- **Non-goal:** syncing the choice across devices — device-local like `eodTime`.
- **Anti-goal:** a notification when the list is empty, or one showing a stale
  count.

## Approaches
- **A. One-shot, re-armed from storage (chosen).** Same pattern as
  `refreshEndOfDayPrompt`: compute the next occurrence of weekday+time, schedule
  one notification under a fixed id with the current count/titles; cancel it
  when the list has no open items or the feature is off. Accurate content,
  silent on empty list. Trade-off: if the app isn't opened for over a week, only
  one reminder fires until it is opened again.
- B. `repeats: true` weekly schedule — survives long inactivity, but content
  freezes at arming time and it fires on an empty list. Rejected.
- C. In-app banner only — doesn't reach the user when they're not in the app,
  which is the whole point. Rejected.

## Decided
- Settings fields in the `focus-flow-settings` zustand store:
  `todoWeekly: boolean` (default **true**), `todoWeeklyDay: number`
  (JS numbering, 0 = Sunday; default **0**), `todoWeeklyTime: "HH:mm"`
  (default **"18:00"**). New fields with defaults need no persist migration
  (zustand merges missing keys with defaults).
- `refreshWeeklyTodoPrompt()` in `src/lib/native.ts`, fixed id
  `hashId("todo:weekly")`, `extra: { type: "todo-weekly" }`. Called:
  at boot (next to `refreshEndOfDayPrompt` setup), after every to-do save,
  after a remote sync update, from `applyVibrationSetting` (channel switch),
  and when any of the three settings change.
- If the computed time is now or already past this week, the next one is a week
  later.
- Content: title "To-do list: N items waiting" / "Lista to-do: N rzeczy czeka"
  (Polish plural forms handled), body = first 3 open titles joined with ", ",
  plus "…" if more. Tapping opens the app (default behaviour).
- Settings UI: new block right below the end-of-day block — switch + (when on)
  weekday `Select` and `TimePicker`. Strings in `en` and `pl`.
- Pure logic (next occurrence, notification text) lives in a small module with
  unit tests, so it can be tested without Capacitor.
- Version bump + changelog entry (en/pl) per project rules.

## Left to the builder
- Exact i18n key names and wording polish.
- Whether the to-do save hook is an event from `SimpleToDo` or a
  `registerSaveListener` filter on `STORAGE_KEYS.todo`.
