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
const LENGTHS = {
  focusMinutes: 50,
  shortBreakMinutes: 10,
  longBreakMinutes: 30,
  sessionsBeforeLongBreak: 2,
};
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

describe("settings", () => {
  it("saves the numbers, and uses them from the next phase", async () => {
    await startFocus();
    const running = fake.stored()?.timer;
    const reply = await controller.handleMessage({ type: "saveLengths", lengths: LENGTHS }, NOON + 1);
    expect(reply).toEqual({ ok: true });
    expect(fake.stored()?.settings).toEqual({ ...LENGTHS, sound: true });
    expect(fake.stored()?.timer).toEqual(running);

    await controller.reconcileNow(FOCUS_END);
    await controller.handleMessage({ type: "start", phase: "shortBreak" }, FOCUS_END);
    expect(fake.stored()?.timer).toMatchObject({ plannedMinutes: 10 });
  });

  it("rejects numbers that are not valid and changes nothing", async () => {
    const lengths = { ...LENGTHS, focusMinutes: 91 };
    expect(await controller.handleMessage({ type: "saveLengths", lengths }, NOON)).toEqual(REJECTED);
    expect(fake.set).not.toHaveBeenCalled();
  });
});

describe("data saved by 0.4.0", () => {
  // Exactly what 0.4.0 stores: no sound setting.
  const settings = {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
  } as StoredData["settings"];
  const session = {
    id: "old",
    startedAt: NOON - 60 * MINUTE_MS,
    endedAt: NOON - 35 * MINUTE_MS,
    plannedMinutes: 25,
    outcome: "completed" as const,
    interruptions: [{ at: NOON - 50 * MINUTE_MS, kind: "self" as const }],
  };
  const active = {
    sessionId: "s1",
    startedAt: NOON,
    endsAt: FOCUS_END,
    plannedMinutes: 25,
    interruptions: [{ at: NOON + 1, kind: "external" as const }],
  };
  const TIMERS: StoredData["timer"][] = [
    { status: "idle", next: "shortBreak", since: NOON - 35 * MINUTE_MS },
    { status: "running", phase: "focus", ...active },
    { status: "needsReview", phase: "focus", ...active },
  ];
  const saved = (timer: StoredData["timer"], version = DISCLOSURE_VERSION): StoredData => ({
    schemaVersion: 1,
    consent: { version, acceptedAt: 1 },
    settings,
    timer,
    cycle: { completed: 1, localDate: "2026-01-10" },
    sessions: [session],
  });

  it.each(TIMERS)("changes nothing when it is read while $status", async (timer) => {
    fake.reset(saved(timer));
    await controller.reconcileNow(NOON + 2);
    expect(fake.set).not.toHaveBeenCalled();
    expect(fake.stored()).toEqual(saved(timer));
  });

  it.each(TIMERS)("only adds the sound setting with the next change while $status", async (timer) => {
    fake.reset(saved(timer));
    await controller.handleMessage({ type: "setSound", on: true }, NOON + 2);
    expect(fake.stored()).toEqual({ ...saved(timer), settings: { ...settings, sound: true } });
  });

  it("plays the sound for a session that 0.4.0 started", async () => {
    fake.reset(saved({ status: "running", phase: "focus", ...active }));
    await controller.reconcileNow(FOCUS_END);
    expect(fake.playSound).toHaveBeenCalledOnce();
    expect(fake.stored()?.sessions).toHaveLength(2);
  });

  it("keeps it unchanged when it has an older consent", async () => {
    const data = saved({ status: "running", phase: "focus", ...active }, DISCLOSURE_VERSION - 1);
    fake.reset(data);
    await controller.reconcileNow(FOCUS_END);
    expect(fake.stored()).toEqual(data);
    expect(fake.playSound).not.toHaveBeenCalled();
  });
});

describe("sound and notification", () => {
  const PHASE_END = "phase-end";
  const BREAK_END = FOCUS_END + 5 * MINUTE_MS;

  beforeEach(() => {
    fake.permission.granted = true;
  });

  async function startBreak() {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    await controller.handleMessage({ type: "start", phase: "shortBreak" }, FOCUS_END);
    fake.playSound.mockClear();
    fake.notify.mockClear();
    fake.offscreen.open = false;
  }

  it.each([0, 2 * MINUTE_MS])("announces focus once when it ends %i ms late", async (delay) => {
    await startFocus();
    await Promise.all([1, 2, 3].map(() => controller.reconcileNow(FOCUS_END + delay)));
    expect(fake.playSound).toHaveBeenCalledOnce();
    expect(fake.notify).toHaveBeenCalledOnce();
    expect(fake.notifications.get(PHASE_END)).toEqual({
      title: "Focus session complete",
      message: "Time for a short break.",
    });
  });

  it("announces the end of a break, and replaces the notification before it", async () => {
    await startBreak();
    fake.notifications.set(PHASE_END, { title: "Test notification", message: "" });
    await controller.reconcileNow(BREAK_END);
    expect(fake.playSound).toHaveBeenCalledOnce();
    expect([...fake.notifications]).toEqual([
      [PHASE_END, { title: "Break over", message: expect.stringContaining("focus session") }],
    ]);
  });

  it("announces a long break when it is next", async () => {
    await controller.handleMessage(
      { type: "saveLengths", lengths: { ...LENGTHS, focusMinutes: 25 } },
      NOON,
    );
    const { timer, ...rest } = fake.stored() as StoredData;
    fake.reset({ ...rest, timer, cycle: { ...rest.cycle, completed: 1 } });
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    expect(fake.notifications.get(PHASE_END)?.message).toBe("Time for a long break.");
  });

  it("is silent when a focus session or a break ends late", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END + 2 * MINUTE_MS + 1);
    expect(fake.playSound).not.toHaveBeenCalled();
    expect(fake.notify).not.toHaveBeenCalled();

    fake.reset();
    await controller.handleMessage(ACCEPT, NOON);
    await startBreak();
    await controller.reconcileNow(BREAK_END + 2 * MINUTE_MS + 1);
    expect(fake.playSound).not.toHaveBeenCalled();
    expect(fake.notify).not.toHaveBeenCalled();
  });

  it("is silent when a session is abandoned or a break is skipped", async () => {
    const sessionId = await startFocus();
    await controller.handleMessage({ type: "abandon", sessionId }, NOON + 1);
    expect(fake.playSound).not.toHaveBeenCalled();

    await startBreak();
    const timer = fake.stored()?.timer;
    if (timer?.status !== "running") throw new Error("not running");
    await controller.handleMessage(
      { type: "skipRunningBreak", sessionId: timer.sessionId },
      FOCUS_END + 1,
    );
    expect(fake.playSound).not.toHaveBeenCalled();
    expect(fake.notify).not.toHaveBeenCalled();
  });

  it("is silent when the end could not be saved, and announces it later", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await startFocus();
    fake.set.mockRejectedValueOnce(new Error("no space"));
    await controller.reconcileNow(FOCUS_END);
    expect(fake.playSound).not.toHaveBeenCalled();
    expect(fake.notify).not.toHaveBeenCalled();
    await controller.reconcileNow(FOCUS_END + MINUTE_MS);
    expect(fake.playSound).toHaveBeenCalledOnce();
    expect(fake.notify).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("follows each setting", async () => {
    fake.permission.granted = false;
    await controller.handleMessage({ type: "setSound", on: false }, NOON);
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    expect(fake.playSound).not.toHaveBeenCalled();
    expect(fake.notify).not.toHaveBeenCalled();
    expect(fake.stored()?.sessions).toHaveLength(1);
  });

  it("does not open a second sound page", async () => {
    await startFocus();
    fake.offscreen.open = true;
    await controller.reconcileNow(FOCUS_END);
    expect(fake.playSound).not.toHaveBeenCalled();
  });

  it("keeps the session if the sound and the notification fail", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await startFocus();
    fake.playSound.mockRejectedValueOnce(new Error("audio"));
    fake.notify.mockRejectedValueOnce(new Error("system"));
    expect(await controller.handleMessage({ type: "sync" }, FOCUS_END)).toEqual({ ok: true });
    expect(fake.stored()?.sessions).toHaveLength(1);
    expect(fake.alarms.size).toBe(0);
    log.mockRestore();
  });

  it("clears the notification when the next phase starts, and not before", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    await controller.reconcileNow(FOCUS_END + MINUTE_MS);
    expect(fake.notifications.size).toBe(1);
    await controller.handleMessage({ type: "start", phase: "shortBreak" }, FOCUS_END + MINUTE_MS);
    expect(fake.notifications.size).toBe(0);
  });

  it("only closes the notification when it is clicked", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    await import("./index.ts");
    const before = fake.stored();
    fake.listeners.notificationClicked?.(PHASE_END as never);
    await vi.waitFor(() => expect(fake.notifications.size).toBe(0));
    expect(fake.stored()?.timer).toEqual(before?.timer);
  });

  it("deletes the data before the notification and the permission", async () => {
    await startFocus();
    await controller.reconcileNow(FOCUS_END);
    fake.removePermission.mockImplementationOnce(async () => {
      // The settings page relies on this order to know why the permission was removed.
      expect(fake.stored()).toBeUndefined();
      expect(fake.notifications.size).toBe(0);
      fake.permission.granted = false;
      return true;
    });
    await controller.handleMessage({ type: "deleteAll" }, FOCUS_END + 1);
    expect(fake.removePermission).toHaveBeenCalledOnce();
    expect(fake.permission.granted).toBe(false);
  });

  it("removes the permission later if that fails during the deletion", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fake.removePermission.mockRejectedValueOnce(new Error("permission"));
    expect(await controller.handleMessage({ type: "deleteAll" }, NOON)).toEqual({ ok: true });
    expect(fake.stored()).toBeUndefined();
    expect(fake.permission.granted).toBe(true);
    await controller.reconcileNow(NOON + 1);
    expect(fake.permission.granted).toBe(false);
    log.mockRestore();
  });
});

describe("consent", () => {
  const COMMANDS: Message[] = [
    START,
    { type: "setSound", on: false },
    { type: "saveLengths", lengths: LENGTHS },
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
  expect(Object.keys(fake.listeners).sort()).toEqual(["alarm",
    "installed",
    "message",
    "notificationClicked",
    "permissionAdded",
    "startup",
  ]);
  await vi.waitFor(() => expect(fake.badge.text).toBe("?"));
  vi.useRealTimers();
});
