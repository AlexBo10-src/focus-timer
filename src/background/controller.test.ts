import { beforeEach, describe, expect, it, vi } from "vitest";
import { DISCLOSURE_VERSION } from "../core/consent.ts";
import { createInitialData, MINUTE_MS, RETENTION_MS } from "../core/timer.ts";
import type { StoredData } from "../core/types.ts";
import type { Message } from "../messages.ts";
import { installFakeChrome } from "./fakeChrome.ts";

const NOON = new Date(2026, 0, 10, 12).getTime();
const FOCUS_END = NOON + 25 * MINUTE_MS;
const ACCEPT = { type: "acceptDisclosure", version: DISCLOSURE_VERSION } as const;
const START = { type: "start", phase: "focus" } as const;
const REJECTED = { ok: false, reason: "rejected" };

let fake: ReturnType<typeof installFakeChrome>;
let controller: typeof import("./controller.ts");

// Loads the module again, which loses its memory like a stopped service worker.
async function restartServiceWorker() {
  vi.resetModules();
  controller = await import("./controller.ts");
}

beforeEach(async () => {
  fake = installFakeChrome();
  await restartServiceWorker();
  await controller.handleMessage(ACCEPT, NOON);
  fake.set.mockClear();
});

async function startFocus(): Promise<string> {
  const reply = await controller.handleMessage({ type: "start", phase: "focus" }, NOON);
  expect(reply).toEqual({ ok: true });
  const timer = fake.stored()?.timer;
  if (timer?.status !== "running") throw new Error("not running");
  return timer.sessionId;
}

describe("reconcile", () => {
  it("writes nothing when nothing changed", async () => {
    await controller.reconcileNow(NOON);
    expect(fake.set).not.toHaveBeenCalled();
    expect(fake.badge.text).toBe("");
  });

  it("creates both alarms and the badge when a phase starts", async () => {
    const id = await startFocus();
    expect(Object.fromEntries(fake.alarms)).toEqual({
      [`phase-end:${id}`]: { when: FOCUS_END },
      [`badge:${id}`]: { when: NOON + MINUTE_MS, periodInMinutes: 1 },
    });
    expect(fake.badge.text).toBe("25");
  });

  it("recreates missing alarms on the same schedule and clears leftover ones", async () => {
    const id = await startFocus();
    fake.alarms.clear();
    fake.alarms.set("phase-end:old", { when: NOON });
    await controller.reconcileNow(NOON + 90_000);
    expect(Object.fromEntries(fake.alarms)).toEqual({
      [`phase-end:${id}`]: { when: FOCUS_END },
      [`badge:${id}`]: { when: NOON + 2 * MINUTE_MS, periodInMinutes: 1 },
    });
    expect(fake.badge.text).toBe("24");
  });

  it("does not create an existing alarm again", async () => {
    await startFocus();
    fake.create.mockClear();
    await controller.reconcileNow(NOON + MINUTE_MS);
    expect(fake.create).not.toHaveBeenCalled();
  });

  it("saves a session once when called several times at the end", async () => {
    await startFocus();
    await Promise.all([1, 2, 3].map(() => controller.reconcileNow(FOCUS_END)));
    expect(fake.stored()?.sessions).toHaveLength(1);
    expect(fake.alarms.size).toBe(0);
    expect(fake.badge.text).toBe("");
  });

  it("shows ? and clears the alarms when review is needed", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END + 3 * MINUTE_MS);
    expect(fake.badge.text).toBe("?");
    expect(fake.alarms.size).toBe(0);
  });

  it("continues after the service worker stops", async () => {
    await startFocus();
    await restartServiceWorker();
    await controller.reconcileNow(FOCUS_END);
    expect(fake.stored()?.sessions).toMatchObject([{ outcome: "completed" }]);
  });
});

describe("commands", () => {
  it("counts every rapid interruption, in order", async () => {
    const sessionId = await startFocus();
    const clicks = Array.from({ length: 20 }, (_, index) => ({
      at: NOON + index,
      kind: index % 2 ? ("external" as const) : ("self" as const),
    }));
    await Promise.all(
      clicks.map(({ at, kind }) =>
        controller.handleMessage({ type: "logInterruption", sessionId, kind }, at),
      ),
    );
    expect(fake.stored()?.timer).toMatchObject({ interruptions: clicks });
  });

  it("starts one session on a double start", async () => {
    const start = () => controller.handleMessage({ type: "start", phase: "focus" }, NOON);
    expect(await Promise.all([start(), start()])).toEqual([
      { ok: true },
      { ok: false, reason: "rejected" },
    ]);
    expect(fake.alarms.size).toBe(2);
  });

  it('does not start focus when "Start break" is clicked after midnight', async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    const reply = await controller.handleMessage(
      { type: "start", phase: "shortBreak" },
      new Date(2026, 0, 11, 0, 5).getTime(),
    );
    expect(reply).toEqual({ ok: false, reason: "rejected" });
    // The rejected click still saves the new suggestion, so the popup can show it.
    expect(fake.stored()?.timer).toEqual({ status: "idle", next: "focus", since: FOCUS_END });
  });

  it('applies the new-day rule after "Yes"', async () => {
    const sessionId = await startFocus();
    await controller.handleMessage(
      { type: "answerReview", sessionId, counts: true },
      new Date(2026, 0, 11, 9).getTime(),
    );
    expect(fake.stored()).toMatchObject<Partial<StoredData>>({
      timer: { status: "idle", next: "focus", since: FOCUS_END },
    });
    expect(fake.stored()?.sessions).toMatchObject([{ outcome: "completed" }]);
  });

  it("reports a failed save, keeps the old state, and still handles the next command", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fake.set.mockRejectedValueOnce(new Error("no space"));
    const start = () => controller.handleMessage({ type: "start", phase: "focus" }, NOON);
    expect(await start()).toEqual({ ok: false, reason: "failed" });
    expect(fake.stored()?.timer.status).toBe("idle");
    expect(fake.alarms.size).toBe(0);
    expect(await start()).toEqual({ ok: true });
    log.mockRestore();
  });

  it("accepts a saved command if an alarm fails, and repairs the alarm later", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fake.create.mockRejectedValueOnce(new Error("alarm failed"));
    await startFocus();
    await controller.reconcileNow(NOON + 1);
    expect(fake.alarms.size).toBe(2);
    log.mockRestore();
  });
});

describe("consent", () => {
  const COMMANDS: Message[] = [
    START,
    { type: "skipSuggestedBreak", phase: "shortBreak" },
    { type: "skipRunningBreak", sessionId: "s1" },
    { type: "logInterruption", sessionId: "s1", kind: "self" },
    { type: "abandon", sessionId: "s1" },
    { type: "answerReview", sessionId: "s1", counts: true },
  ];

  it.each(COMMANDS)("rejects $type and writes nothing without consent", async (command) => {
    fake.reset();
    expect(await controller.handleMessage(command, NOON)).toEqual(REJECTED);
    await controller.reconcileNow(NOON);
    expect(fake.set).not.toHaveBeenCalled();
    expect(fake.alarms.size).toBe(0);
  });

  it("deletes data and alarms that M2 saved without consent", async () => {
    await startFocus();
    const m2 = fake.stored();
    if (!m2) throw new Error("nothing stored");
    fake.reset({ ...m2, consent: null });
    await controller.reconcileNow(NOON);
    expect(fake.stored()).toBeUndefined();
    expect(fake.alarms.size).toBe(0);
    expect(fake.badge.text).toBe("");
  });

  it("saves the version and time, and then allows a session", async () => {
    fake.reset();
    expect(await controller.handleMessage(ACCEPT, NOON)).toEqual({ ok: true });
    expect(fake.stored()).toEqual({
      ...createInitialData(NOON),
      consent: { version: DISCLOSURE_VERSION, acceptedAt: NOON },
    });
    await startFocus();
  });

  it("changes nothing when the current version is accepted again", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    const before = fake.stored();
    fake.set.mockClear();
    expect(await controller.handleMessage(ACCEPT, FOCUS_END + 1)).toEqual({ ok: true });
    expect(fake.set).not.toHaveBeenCalled();
    expect(fake.clear).not.toHaveBeenCalled();
    expect(fake.stored()).toEqual(before);
  });

  it("keeps the first acceptance on a double click", async () => {
    fake.reset();
    await Promise.all([
      controller.handleMessage(ACCEPT, NOON),
      controller.handleMessage(START, NOON + 1),
      controller.handleMessage(ACCEPT, NOON + 2),
    ]);
    expect(fake.stored()?.consent?.acceptedAt).toBe(NOON);
    expect(fake.stored()?.timer.status).toBe("running");
  });
});

describe("delete all data", () => {
  const DELETE = { type: "deleteAll" } as const;

  function expectNothingLeft() {
    expect(fake.stored()).toBeUndefined();
    expect(fake.alarms.size).toBe(0);
    expect(fake.badge.text).toBe("");
  }

  it("stops a running timer, and a late alarm does not bring anything back", async () => {
    await startFocus();
    expect(await controller.handleMessage(DELETE, NOON + 1)).toEqual({ ok: true });
    expectNothingLeft();
    await controller.reconcileNow(FOCUS_END);
    expectNothingLeft();
  });

  it("deletes a session in review", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END + 3 * MINUTE_MS);
    await controller.handleMessage(DELETE, FOCUS_END + 4 * MINUTE_MS);
    expectNothingLeft();
  });

  it("deletes the result of earlier commands and rejects later ones", async () => {
    const sessionId = await startFocus();
    const interrupt = { type: "logInterruption", sessionId, kind: "self" } as const;
    const replies = await Promise.all(
      [interrupt, DELETE, interrupt, START].map((message) =>
        controller.handleMessage(message, NOON + 1),
      ),
    );
    expect(replies).toEqual([{ ok: true }, { ok: true }, REJECTED, REJECTED]);
    expectNothingLeft();
  });

  it("changes nothing when storage cannot be cleared", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await startFocus();
    const before = fake.stored();
    fake.clear.mockRejectedValueOnce(new Error("disk"));
    const reply = await controller.handleMessage(DELETE, NOON + 1);
    expect(reply).toEqual({ ok: false, reason: "failed" });
    expect(fake.stored()).toEqual(before);
    expect(fake.alarms.size).toBe(2);
    log.mockRestore();
  });

  it("cleans up alarms later if that part fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await startFocus();
    fake.clearAlarm.mockRejectedValueOnce(new Error("alarm failed"));
    expect(await controller.handleMessage(DELETE, NOON + 1)).toEqual({ ok: true });
    expect(fake.stored()).toBeUndefined();
    await controller.reconcileNow(NOON + 2);
    expectNothingLeft();
    log.mockRestore();
  });
});

it("discards a session that waited more than 90 days for review", async () => {
  await startFocus();
  await controller.reconcileNow(NOON + RETENTION_MS);
  expect(fake.badge.text).toBe("?");
  await controller.reconcileNow(NOON + RETENTION_MS + 1);
  expect(fake.stored()).toMatchObject({ timer: { status: "idle", next: "focus" }, sessions: [] });
  expect(fake.badge.text).toBe("");
});

it("registers every listener and reconciles when the service worker starts", async () => {
  await startFocus();
  vi.useFakeTimers({ now: FOCUS_END + 3 * MINUTE_MS, toFake: ["Date"] });
  await import("./index.ts");
  expect(Object.keys(fake.listeners).sort()).toEqual(["alarm", "installed", "message", "startup"]);
  await vi.waitFor(() => expect(fake.badge.text).toBe("?"));
  vi.useRealTimers();
});
