import { hasConsent, processMessage } from "../core/consent.ts";
import type { RunningPhase, StoredData } from "../core/types.ts";
import type { Message, Reply } from "../messages.ts";
import { clearNotification, showPhaseEnd, turnOffNotifications } from "../notification.ts";
import { clearData, loadData, saveData } from "../storage.ts";
import { applyEffects } from "./effects.ts";
import { playSoundOffscreen } from "./offscreen.ts";
import { createQueue } from "./queue.ts";

const enqueue = createQueue();

export async function handleMessage(message: Message, now = Date.now()): Promise<Reply> {
  try {
    const accepted = await enqueue(() => update(message, now));
    return accepted ? { ok: true } : { ok: false, reason: "rejected" };
  } catch (error) {
    console.error("Could not update the data.", error);
    return { ok: false, reason: "failed" };
  }
}

export async function reconcileNow(now = Date.now()): Promise<void> {
  await handleMessage({ type: "sync" }, now);
}

// Returns false when the message was rejected. Reads storage every time, because
// Chrome can stop the service worker and lose anything kept in memory.
async function update(message: Message, now: number): Promise<boolean> {
  const stored = await loadData();
  const { data, accepted, ended } = processMessage(stored, message, now, crypto.randomUUID());

  if (!data) {
    if (stored || message.type === "deleteAll") await clearData();
  } else if (data !== stored) {
    await saveData(data);
  }
  // The change is already saved, so nothing below can make it fail. The next reconcile
  // repairs the alarms, the badge, and the permission.
  await Promise.all([
    // Without consent the timer does not run, so it has no alarms or badge.
    logFailure("update the alarms or the badge", () =>
      applyEffects(hasConsent(data) ? data.timer : null, now),
    ),
    logFailure("update the notification", () => updateNotification(stored, data, ended)),
    logFailure("play the sound", async () => {
      if (ended && data?.settings.sound) await playSoundOffscreen();
    }),
  ]);
  return accepted;
}

// With no data left, the permission goes too. Starting a phase clears the last notification.
async function updateNotification(
  before: StoredData | undefined,
  after: StoredData | undefined,
  ended: RunningPhase | null | undefined,
): Promise<void> {
  if (!after) {
    await turnOffNotifications();
  } else if (after.timer.status === "running" && before?.timer.status !== "running") {
    await clearNotification();
  } else if (ended && after.timer.status === "idle") {
    await showPhaseEnd(ended, after.timer.next);
  }
}

async function logFailure(action: string, task: () => Promise<void>): Promise<void> {
  try {
    await task();
  } catch (error) {
    console.error(`Could not ${action}.`, error);
  }
}
