import { hasConsent, processMessage } from "../core/consent.ts";
import type { Message, Reply } from "../messages.ts";
import { clearData, loadData, saveData } from "../storage.ts";
import { applyEffects } from "./effects.ts";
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
  const { data, accepted } = processMessage(stored, message, now, crypto.randomUUID());

  if (!data) {
    if (stored || message.type === "deleteAll") await clearData();
  } else if (data !== stored) {
    await saveData(data);
  }
  try {
    // Without consent the timer does not run, so it has no alarms or badge.
    await applyEffects(hasConsent(data) ? data.timer : null, now);
  } catch (error) {
    // The change is already saved. The next reconcile repairs the alarms and the badge.
    console.error("Could not update the alarms or the badge.", error);
  }
  return accepted;
}
