import { expect, it } from "vitest";
import { cycleProgress } from "./cycleProgress.ts";
import { applyCommand, createInitialData, MINUTE_MS, reconcile } from "./timer.ts";
import type { BreakPhase, StoredData } from "./types.ts";

const NOON = new Date(2026, 0, 10, 12).getTime();
const idle = (next: "focus" | BreakPhase, completed: number): StoredData => ({
  ...createInitialData(NOON),
  timer: { status: "idle", next, since: NOON },
  cycle: { completed, localDate: "2026-01-10" },
});
function start(data: StoredData, now: number): StoredData {
  if (data.timer.status !== "idle") throw new Error("not idle");
  const started = applyCommand(data, { type: "start", phase: data.timer.next }, now, "s1");
  if (!started) throw new Error("rejected");
  return started;
}

it.each([
  ["focus", 2],
  ["shortBreak", 2],
  ["longBreak", 4],
] as const)("is the same for %s when suggested and when running", (phase, done) => {
  const data = idle(phase, done);
  const expected = { phase, done, total: 4 };
  expect(cycleProgress(data, NOON)).toEqual(expected);
  expect(cycleProgress(start(data, NOON), NOON)).toEqual(expected);
});

it("does not change in review, and advances only if the session counts", () => {
  const late = NOON + 30 * MINUTE_MS;
  const review = reconcile(start(idle("focus", 2), NOON), late);
  expect(cycleProgress(review, late)).toMatchObject({ phase: "focus", done: 2 });
  const answer = (counts: boolean) => {
    const data = applyCommand(review, { type: "answerReview", sessionId: "s1", counts }, late, "");
    return data && cycleProgress(data, late);
  };
  expect(answer(true)).toMatchObject({ phase: "shortBreak", done: 3 });
  expect(answer(false)).toMatchObject({ phase: "focus", done: 2 });
});

it("starts again on a new day, before focus is started", () => {
  const nextDay = new Date(2026, 0, 11, 9).getTime();
  expect(cycleProgress(idle("focus", 2), nextDay).done).toBe(0);
});

it("keeps the progress while a session and its break cross midnight", () => {
  const beforeMidnight = new Date(2026, 0, 10, 23, 50).getTime();
  const afterMidnight = beforeMidnight + 25 * MINUTE_MS;
  const running = start(idle("focus", 2), beforeMidnight);
  expect(cycleProgress(running, afterMidnight - 1).done).toBe(2);
  const ended = reconcile(running, afterMidnight);
  expect(cycleProgress(ended, afterMidnight)).toMatchObject({ phase: "shortBreak", done: 3 });
});
