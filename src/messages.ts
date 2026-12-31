import type { BreakPhase, InterruptionKind, Lengths, RunningPhase } from "./core/types.ts";

// Each command says what the user was looking at, so an outdated click can be rejected.
export type Command =
  | { type: "start"; phase: RunningPhase }
  | { type: "skipSuggestedBreak"; phase: BreakPhase }
  | { type: "skipRunningBreak"; sessionId: string }
  | { type: "logInterruption"; sessionId: string; kind: InterruptionKind }
  | { type: "abandon"; sessionId: string }
  | { type: "answerReview"; sessionId: string; counts: boolean };

// Sent by the settings page. The service worker checks the numbers again.
export type SettingsChange =
  | { type: "saveLengths"; lengths: Lengths }
  | { type: "setSound"; on: boolean };

// "sync" asks the service worker to reconcile without changing anything else.
// "acceptDisclosure" names the version the user saw, so an outdated screen cannot accept.
export type Message =
  | Command
  | SettingsChange
  | { type: "sync" }
  | { type: "acceptDisclosure"; version: number }
  | { type: "deleteAll" };

// "rejected": the command does not match the current state, a number is not valid, or there is no consent. "failed": it could not be saved.
export type Reply = { ok: true } | { ok: false; reason: "rejected" | "failed" };
