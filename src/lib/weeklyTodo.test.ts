import { test } from "node:test";
import assert from "node:assert/strict";
import { nextWeeklyAt, weeklyTodoText } from "./weeklyTodo.ts";

// 2026-12-09 is a Wednesday; 2026-12-13 a Sunday.
test("nextWeeklyAt: later in the week lands on that weekday at the time", () => {
  assert.deepEqual(
    nextWeeklyAt(new Date(2026, 11, 9, 10, 0), 0, "18:00"),
    new Date(2026, 11, 13, 18, 0),
  );
});

test("nextWeeklyAt: chosen day is today and the time is still ahead -> today", () => {
  assert.deepEqual(
    nextWeeklyAt(new Date(2026, 11, 13, 10, 0), 0, "18:00"),
    new Date(2026, 11, 13, 18, 0),
  );
});

test("nextWeeklyAt: chosen day is today and the time has come -> next week", () => {
  assert.deepEqual(
    nextWeeklyAt(new Date(2026, 11, 13, 18, 0), 0, "18:00"),
    new Date(2026, 11, 20, 18, 0),
  );
});

test("nextWeeklyAt: keeps the local hour across a DST change", () => {
  const at = nextWeeklyAt(new Date(2027, 2, 24, 10, 0), 0, "18:00");
  assert.equal(at.getDate(), 28);
  assert.equal(at.getHours(), 18);
  assert.equal(at.getMinutes(), 0);
});

test("weeklyTodoText: empty list -> null", () => {
  assert.equal(weeklyTodoText([], "en"), null);
});

test("weeklyTodoText: en singular", () => {
  assert.deepEqual(weeklyTodoText(["Buy milk"], "en"), {
    title: "To-do list: 1 item waiting",
    body: "Buy milk",
  });
});

test("weeklyTodoText: en shows three titles then an ellipsis", () => {
  assert.deepEqual(weeklyTodoText(["a", "b", "c", "d"], "en"), {
    title: "To-do list: 4 items waiting",
    body: "a, b, c, …",
  });
});

test("weeklyTodoText: pl plural forms", () => {
  const titleFor = (n: number) =>
    weeklyTodoText(
      Array.from({ length: n }, (_, i) => `t${i}`),
      "pl",
    )!.title;
  assert.equal(titleFor(1), "Lista to-do: 1 rzecz czeka");
  assert.equal(titleFor(3), "Lista to-do: 3 rzeczy czekają");
  assert.equal(titleFor(5), "Lista to-do: 5 rzeczy czeka");
  assert.equal(titleFor(12), "Lista to-do: 12 rzeczy czeka");
  assert.equal(titleFor(22), "Lista to-do: 22 rzeczy czekają");
});

test("weeklyTodoText: long titles are cut to 40 chars", () => {
  const long = "x".repeat(60);
  assert.equal(weeklyTodoText([long], "en")!.body, "x".repeat(40) + "…");
});
