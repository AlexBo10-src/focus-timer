import { describe, expect, it } from "vitest";
import type { Command } from "../messages.ts";
import {
  applyCommand,
  createInitialData,
  minutesRemaining,
  MINUTE_MS,
  reconcile,
  RETENTION_MS,
} from "./timer.ts";
import type { BreakPhase, RunningPhase, StoredData } from "./types.ts";

const time = (day: number, hour: number, minute = 0) =>
  new Date(2026, 0, day, hour, minute).getTime();
const NOON = time(10, 12);
const FOCUS_END = NOON + 25 * MINUTE_MS;

// Same steps as the service worker. Throws if the command is rejected.
function run(data: StoredData, command: Command, now: number, id = "s1"): StoredData {
  const changed = applyCommand(reconcile(data, now), command, now, id);
  if (!changed) throw new Error(`${command.type} was rejected`);
  return reconcile(changed, now);
}

const start = (data: StoredData, phase: RunningPhase, now: number, id = "s1") =>
  run(data, { type: "start", phase }, now, id);
const focusing = (now = NOON) => start(createInitialData(now), "focus", now);
const idleBefore = (next: BreakPhase, completed = 1): StoredData => ({
  ...createInitialData(NOON),
  timer: { status: "idle", next, since: NOON },
  cycle: { completed, localDate: "2026-01-10" },
});
const inBreak = (phase: BreakPhase, completed = 1) =>
  start(idleBefore(phase, completed), phase, NOON, "b1");
const inReview = () => reconcile(focusing(), FOCUS_END + 3 * MINUTE_MS);

describe("start", () => {
  it("runs focus for the configured time", () => {
    expect(focusing().timer).toEqual({
      status: "running",
      phase: "focus",
      sessionId: "s1",
      startedAt: NOON,
      endsAt: FOCUS_END,
      plannedMinutes: 25,
      interruptions: [],
    });
  });

  it.each([
    ["shortBreak", 5],
    ["longBreak", 15],
  ] as const)("runs %s for the configured time", (phase, minutes) => {
    expect(inBreak(phase).timer).toMatchObject({
      phase,
      endsAt: NOON + minutes * MINUTE_MS,
    });
  });
});

describe("focus endings", () => {
  it("does not end early", () => {
    const data = focusing();
    expect(reconcile(data, FOCUS_END - 1)).toBe(data);
  });

  it.each([
    ["on time", 0],
    ["exactly 2 minutes late", 2 * MINUTE_MS],
  ])("completes %s, with the scheduled end", (_name, delay) => {
    const data = reconcile(focusing(), FOCUS_END + delay);
    expect(data.timer).toEqual({ status: "idle", next: "shortBreak", since: FOCUS_END });
    expect(data.cycle.completed).toBe(1);
    expect(data.sessions).toEqual([
      {
        id: "s1",
        startedAt: NOON,
        endedAt: FOCUS_END,
        plannedMinutes: 25,
        outcome: "completed",
        interruptions: [],
      },
    ]);
  });

  it("asks for review when it is more than 2 minutes late", () => {
    const data = reconcile(focusing(), FOCUS_END + 2 * MINUTE_MS + 1);
    expect(data.timer).toMatchObject({ status: "needsReview", sessionId: "s1" });
    expect(data.sessions).toEqual([]);
    expect(data.cycle.completed).toBe(0);
  });

  it("saves a session once when repeated", () => {
    const data = reconcile(focusing(), FOCUS_END);
    expect(reconcile(data, FOCUS_END + 1)).toBe(data);
  });

  it("abandons at the click time and suggests focus", () => {
    const now = NOON + MINUTE_MS;
    const data = run(focusing(), { type: "abandon", sessionId: "s1" }, now);
    expect(data.timer).toEqual({ status: "idle", next: "focus", since: now });
    expect(data.sessions).toMatchObject([{ outcome: "abandoned", endedAt: now }]);
    expect(data.cycle.completed).toBe(0);
  });
});

describe("review", () => {
  it("does not change when repeated", () => {
    const data = inReview();
    expect(reconcile(data, time(12, 9))).toBe(data);
  });

  it.each([
    [true, "completed", "shortBreak", 1],
    [false, "abandoned", "focus", 0],
  ] as const)("answer %s saves it as %s", (counts, outcome, next, completed) => {
    const data = run(
      inReview(),
      { type: "answerReview", sessionId: "s1", counts },
      FOCUS_END + 10 * MINUTE_MS,
    );
    expect(data.sessions).toMatchObject([{ outcome, endedAt: FOCUS_END }]);
    expect(data.timer).toEqual({ status: "idle", next, since: FOCUS_END });
    expect(data.cycle.completed).toBe(completed);
  });

  it('saves "Yes" on the next day and suggests focus', () => {
    const data = run(
      inReview(),
      { type: "answerReview", sessionId: "s1", counts: true },
      time(11, 9),
    );
    expect(data.sessions).toMatchObject([{ outcome: "completed", endedAt: FOCUS_END }]);
    expect(data.timer).toEqual({ status: "idle", next: "focus", since: FOCUS_END });
  });
});

describe("breaks", () => {
  it.each([0, 60 * MINUTE_MS])("ends silently when %i ms late", (delay) => {
    const end = NOON + 5 * MINUTE_MS;
    const data = reconcile(inBreak("shortBreak"), end + delay);
    expect(data.timer).toEqual({ status: "idle", next: "focus", since: end });
    expect(data.cycle.completed).toBe(1);
    expect(data.sessions).toEqual([]);
  });

  it("resets the cycle when a long break ends", () => {
    expect(reconcile(inBreak("longBreak", 4), NOON + 15 * MINUTE_MS).cycle.completed).toBe(0);
  });

  it.each([
    ["shortBreak", 1],
    ["longBreak", 0],
  ] as const)("skips a suggested or running %s", (phase, completed) => {
    const now = NOON + 1000;
    const before = run(idleBefore(phase), { type: "skipSuggestedBreak", phase }, now);
    const during = run(inBreak(phase), { type: "skipRunningBreak", sessionId: "b1" }, now);
    for (const data of [before, during]) {
      expect(data.timer).toEqual({ status: "idle", next: "focus", since: now });
      expect(data.cycle.completed).toBe(completed);
    }
  });
});

describe("cycle", () => {
  it("suggests a long break after 4 completed sessions, not counting abandoned ones", () => {
    let data = createInitialData(NOON);
    let now = NOON;
    const suggestions: RunningPhase[] = [];
    for (const [index, abandon] of [false, true, false, false, false].entries()) {
      const id = `s${index}`;
      data = start(data, "focus", now, id);
      if (abandon) {
        data = run(data, { type: "abandon", sessionId: id }, now);
        continue;
      }
      now += 25 * MINUTE_MS;
      data = reconcile(data, now);
      if (data.timer.status !== "idle" || data.timer.next === "focus") throw new Error("no break");
      suggestions.push(data.timer.next);
      if (data.timer.next === "shortBreak") {
        data = run(data, { type: "skipSuggestedBreak", phase: "shortBreak" }, now);
      }
    }
    expect(suggestions).toEqual(["shortBreak", "shortBreak", "shortBreak", "longBreak"]);
  });

  it("resets when focus starts on a new day", () => {
    const yesterday = { ...createInitialData(NOON), cycle: { completed: 3, localDate: "2026-01-09" } };
    expect(focusing().cycle).toEqual({ completed: 0, localDate: "2026-01-10" });
    expect(start(yesterday, "focus", NOON).cycle).toEqual({ completed: 0, localDate: "2026-01-10" });
  });

  it("counts a session that crosses midnight toward its start date", () => {
    const begin = time(10, 23, 50);
    const end = begin + 25 * MINUTE_MS;
    const fourth = {
      ...createInitialData(begin),
      cycle: { completed: 3, localDate: "2026-01-10" },
    };
    const data = reconcile(start(fourth, "focus", begin), end);
    expect(data.cycle).toEqual({ completed: 4, localDate: "2026-01-10" });
    // The break was earned today, so it is still offered.
    expect(data.timer).toEqual({ status: "idle", next: "longBreak", since: end });
  });
});

describe("new-day rule", () => {
  it.each(["shortBreak", "longBreak"] as const)("replaces yesterday's %s with focus", (phase) => {
    const data = idleBefore(phase);
    expect(reconcile(data, time(10, 23, 59))).toBe(data);
    expect(reconcile(data, time(11, 0)).timer).toEqual({
      status: "idle",
      next: "focus",
      since: NOON,
    });
  });

  it("keeps the suggestion if the clock moves to an earlier day", () => {
    const data = idleBefore("shortBreak");
    expect(reconcile(data, time(9, 12))).toBe(data);
  });
});

describe("interruptions", () => {
  const log = (data: StoredData, now: number, kind: "self" | "external") =>
    run(data, { type: "logInterruption", sessionId: "s1", kind }, now);
  const interrupted = () => log(log(focusing(), NOON + 1, "self"), NOON + 2, "external");
  const expected = [
    { at: NOON + 1, kind: "self" },
    { at: NOON + 2, kind: "external" },
  ];

  it("does not change the end time", () => {
    expect(interrupted().timer).toMatchObject({ endsAt: FOCUS_END, interruptions: expected });
  });

  it("keeps them for completed, abandoned, and reviewed sessions", () => {
    const late = FOCUS_END + 3 * MINUTE_MS;
    const results = [
      reconcile(interrupted(), FOCUS_END),
      run(interrupted(), { type: "abandon", sessionId: "s1" }, NOON + 3),
      run(interrupted(), { type: "answerReview", sessionId: "s1", counts: true }, late),
      run(interrupted(), { type: "answerReview", sessionId: "s1", counts: false }, late),
    ];
    for (const { sessions } of results) {
      expect(sessions).toHaveLength(1);
      expect(sessions[0]?.interruptions).toEqual(expected);
    }
  });
});

describe("rejected commands", () => {
  const commands = {
    startFocus: { type: "start", phase: "focus" },
    startShort: { type: "start", phase: "shortBreak" },
    startLong: { type: "start", phase: "longBreak" },
    skipShort: { type: "skipSuggestedBreak", phase: "shortBreak" },
    skipLong: { type: "skipSuggestedBreak", phase: "longBreak" },
    skipRunning: { type: "skipRunningBreak", sessionId: "current" },
    log: { type: "logInterruption", sessionId: "current", kind: "self" },
    abandon: { type: "abandon", sessionId: "current" },
    review: { type: "answerReview", sessionId: "current", counts: true },
  } satisfies Record<string, Command>;

  const states: [string, StoredData, (keyof typeof commands)[]][] = [
    ["idle before focus", createInitialData(NOON), ["startFocus"]],
    ["idle before a short break", idleBefore("shortBreak"), ["startShort", "skipShort"]],
    ["idle before a long break", idleBefore("longBreak"), ["startLong", "skipLong"]],
    ["focus", focusing(), ["log", "abandon"]],
    ["break", inBreak("shortBreak"), ["skipRunning"]],
    ["review", inReview(), ["review"]],
  ];

  it.each(states)("accepts only the available actions in %s", (_name, data, allowed) => {
    const id = data.timer.status === "idle" ? "none" : data.timer.sessionId;
    const accepted = Object.entries(commands)
      .filter(([, command]) => {
        const target = "sessionId" in command ? { ...command, sessionId: id } : command;
        return applyCommand(data, target, NOON, "new") !== null;
      })
      .map(([name]) => name);
    expect(accepted).toEqual(allowed);
  });

  it.each(states)("rejects a command for another session in %s", (_name, data) => {
    for (const command of Object.values(commands)) {
      if ("sessionId" in command) {
        expect(applyCommand(data, command, NOON, "new")).toBeNull();
      }
    }
  });

  it.each(["shortBreak", "longBreak"] as const)(
    "rejects starting or skipping yesterday's %s after midnight",
    (phase) => {
      const today = reconcile(idleBefore(phase), time(11, 0, 5));
      expect(applyCommand(today, { type: "start", phase }, time(11, 0, 5), "new")).toBeNull();
      expect(
        applyCommand(today, { type: "skipSuggestedBreak", phase }, time(11, 0, 5), "new"),
      ).toBeNull();
    },
  );

  it("does not abandon a session that already reached its end", () => {
    const ended = reconcile(focusing(), FOCUS_END + 1);
    expect(
      applyCommand(ended, { type: "abandon", sessionId: "s1" }, FOCUS_END + 1, "new"),
    ).toBeNull();
    expect(ended.sessions).toMatchObject([{ outcome: "completed" }]);
  });
});

it("rounds the remaining minutes up", () => {
  expect(minutesRemaining(FOCUS_END, NOON)).toBe(25);
  expect(minutesRemaining(FOCUS_END, NOON + 1)).toBe(25);
  expect(minutesRemaining(FOCUS_END, NOON + MINUTE_MS)).toBe(24);
  expect(minutesRemaining(FOCUS_END, FOCUS_END - 1)).toBe(1);
});

describe("90-day limit", () => {
  const savedAt = (startedAt: number): StoredData => ({
    ...createInitialData(NOON),
    sessions: [
      {
        id: "old",
        startedAt,
        endedAt: startedAt + 1,
        plannedMinutes: 25,
        outcome: "completed",
        interruptions: [],
      },
    ],
  });

  it.each([
    ["just under", -1, 1],
    ["exactly at", 0, 1],
    ["just over", 1, 0],
  ])("handles a saved session %s the limit", (_name, extra, count) => {
    const data = savedAt(NOON - RETENTION_MS - extra);
    expect(reconcile(data, NOON).sessions).toHaveLength(count);
  });

  it.each([
    ["running", focusing],
    ["in review", inReview],
  ])("discards a session that was %s", (_name, create) => {
    expect(reconcile(create(), NOON + RETENTION_MS).timer.status).toBe("needsReview");
    expect(reconcile(create(), NOON + RETENTION_MS + 1)).toMatchObject({
      timer: { status: "idle", next: "focus" },
      sessions: [],
      cycle: { completed: 0 },
    });
  });

  it("rejects an answer that comes after the limit", () => {
    const now = NOON + RETENTION_MS + 1;
    const answer = { type: "answerReview", sessionId: "s1", counts: true } as const;
    expect(applyCommand(reconcile(inReview(), now), answer, now, "s2")).toBeNull();
  });
});
