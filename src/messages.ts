import type { BreakPhase, InterruptionKind, RunningPhase } from "./core/types.ts";

// Each command says what the user was looking at, so an outdated click can be rejected.
export type Command =
  | { type: "start"; phase: RunningPhase }
  | { type: "skipSuggestedBreak"; phase: BreakPhase }
  | { type: "skipRunningBreak"; sessionId: string }
  | { type: "logInterruption"; sessionId: string; kind: InterruptionKind }
  | { type: "abandon"; sessionId: string }
  | { type: "answerReview"; sessionId: string; counts: boolean };

// "sync" asks the service worker to reconcile without changing anything else.
export type Message = Command | { type: "sync" };

// "rejected": the command no longer matches the timer. "failed": it could not be saved.
export type Reply = { ok: true } | { ok: false; reason: "rejected" | "failed" };
