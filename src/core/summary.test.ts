import { expect, it } from "vitest";
import { summarize } from "./summary.ts";
import type { InterruptionKind, SessionRecord } from "./types.ts";

// Months start at 0. The tests use New York time (vite.config.ts).
const at = (month: number, day: number, hour = 0, minute = 0, second = 0) =>
  new Date(2026, month, day, hour, minute, second).getTime();

function session(
  startedAt: number,
  outcome: SessionRecord["outcome"] = "completed",
  kinds: InterruptionKind[] = [],
): SessionRecord {
  return {
    id: String(startedAt),
    startedAt,
    endedAt: startedAt + 25 * 60_000,
    plannedMinutes: 25,
    outcome,
    interruptions: kinds.map((kind) => ({ at: startedAt + 20 * 60_000, kind })),
  };
}

it("returns zeros without sessions", () => {
  const zeros = { completed: 0, abandoned: 0, interruptions: 0, self: 0, external: 0 };
  expect(summarize([], at(0, 10))).toEqual({ today: zeros, lastSevenDays: zeros });
});

it("adds up outcomes and interruptions of both kinds of session", () => {
  const sessions = [
    session(at(0, 10, 9), "completed", ["self", "external"]),
    session(at(0, 10, 10), "abandoned", ["external"]),
    session(at(0, 9, 10), "abandoned", ["self"]),
  ];
  expect(summarize(sessions, at(0, 10, 12))).toEqual({
    today: { completed: 1, abandoned: 1, interruptions: 3, self: 1, external: 2 },
    lastSevenDays: { completed: 1, abandoned: 2, interruptions: 4, self: 2, external: 2 },
  });
});

it("counts a session and its interruptions on the day it started", () => {
  const sessions = [session(at(0, 9, 23, 50), "completed", ["self"])];
  const { today, lastSevenDays } = summarize(sessions, at(0, 10, 0, 30));
  expect(today).toMatchObject({ completed: 0, interruptions: 0 });
  expect(lastSevenDays).toMatchObject({ completed: 1, interruptions: 1 });
});

// Clocks change on March 8 and November 1, 2026.
it.each([
  ["a normal week", 0, 20],
  ["a week with a 23-hour day", 2, 10],
  ["a week with a 25-hour day", 10, 4],
])("includes 7 local dates in %s", (_name, month, day) => {
  const firstMoment = at(month, day - 6);
  const sessions = [session(firstMoment - 1000), session(firstMoment), session(at(month, day))];
  for (const now of [at(month, day), at(month, day, 23, 59, 59)]) {
    const { today, lastSevenDays } = summarize(sessions, now);
    expect(today.completed).toBe(1);
    expect(lastSevenDays.completed).toBe(2);
  }
});

it("ignores sessions dated after today, for example after the clock is corrected", () => {
  expect(summarize([session(at(0, 11))], at(0, 10, 12)).lastSevenDays.completed).toBe(0);
});
