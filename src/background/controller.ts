import { applyCommand, createInitialData, reconcile } from "../core/timer.ts";
import type { Command, Message, Reply } from "../messages.ts";
import { loadData, saveData } from "../storage.ts";
import { applyEffects } from "./effects.ts";
import { createQueue } from "./queue.ts";

const enqueue = createQueue();

export async function handleMessage(message: Message, now = Date.now()): Promise<Reply> {
  const command = message.type === "sync" ? undefined : message;
  try {
    const accepted = await enqueue(() => update(now, command));
    return accepted ? { ok: true } : { ok: false, reason: "rejected" };
  } catch (error) {
    console.error("Could not update the timer.", error);
    return { ok: false, reason: "failed" };
  }
}

export async function reconcileNow(now = Date.now()): Promise<void> {
  await handleMessage({ type: "sync" }, now);
}

// Returns false when the command was rejected. Reads storage every time, because
// Chrome can stop the service worker and lose anything kept in memory.
async function update(now: number, command?: Command): Promise<boolean> {
  const stored = (await loadData()) ?? createInitialData(now);
  const current = reconcile(stored, now);
  const changed = command
    ? applyCommand(current, command, now, crypto.randomUUID())
    : current;
  const next = changed ? reconcile(changed, now) : current;

  if (next !== stored) {
    await saveData(next);
  }
  try {
    await applyEffects(next.timer, now);
  } catch (error) {
    // The data is already saved. The next reconcile repairs the alarms and the badge.
    console.error("Could not update the alarms or the badge.", error);
  }
  return changed !== null;
}
