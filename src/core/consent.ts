// Consent rules from SPEC 4.1. Increase the version when the data practices change.
import type { Command, Message, SettingsChange } from "../messages.ts";
import { validLengths } from "./settings.ts";
import {
  applyCommand,
  createInitialData,
  deleteExpired,
  phaseEndingOnTime,
  reconcile,
} from "./timer.ts";
import type { RunningPhase, StoredData } from "./types.ts";

export const DISCLOSURE_VERSION = 1;

export interface Result {
  // undefined means that nothing may stay in storage.
  data: StoredData | undefined;
  accepted: boolean;
  // The phase that just ended on time, to announce it.
  ended?: RunningPhase | null;
}

type ConsentedData = StoredData & { consent: NonNullable<StoredData["consent"]> };

export function hasConsent(data: StoredData | undefined): data is ConsentedData {
  return data?.consent?.version === DISCLOSURE_VERSION;
}

// Decides what to store after a message. Every change goes through here, so nothing
// is saved without consent, whatever the popup sends.
export function processMessage(
  stored: StoredData | undefined,
  message: Message,
  now: number,
  newSessionId: string,
): Result {
  if (message.type === "deleteAll") {
    return { data: undefined, accepted: true };
  }
  if (!hasConsent(stored)) {
    // Data without any consent was saved by M2. Data with an older one waits for a new answer.
    const kept = stored?.consent ? deleteExpired(stored, now) : undefined;
    if (message.type === "acceptDisclosure" && message.version === DISCLOSURE_VERSION) {
      const consent = { version: DISCLOSURE_VERSION, acceptedAt: now };
      const data = { ...(kept ?? createInitialData(now)), consent };
      return { data: reconcile(data, now), accepted: true };
    }
    return { data: kept, accepted: message.type === "sync" };
  }
  if (message.type === "acceptDisclosure") {
    return { data: stored, accepted: message.version === DISCLOSURE_VERSION };
  }

  const ended = phaseEndingOnTime(stored, now);
  const current = reconcile(stored, now);
  if (message.type === "sync") {
    return { data: current, accepted: true, ended };
  }
  const changed = applyChange(current, message, now, newSessionId);
  return changed
    ? { data: reconcile(changed, now), accepted: true, ended }
    : { data: current, accepted: false, ended };
}

// Returns null when the change is not valid.
function applyChange(
  data: StoredData,
  message: Command | SettingsChange,
  now: number,
  newSessionId: string,
): StoredData | null {
  if (message.type === "setSound") {
    return { ...data, settings: { ...data.settings, sound: message.on } };
  }
  if (message.type === "saveLengths") {
    const lengths = validLengths(message.lengths);
    return lengths && { ...data, settings: { ...data.settings, ...lengths } };
  }
  return applyCommand(data, message, now, newSessionId);
}
