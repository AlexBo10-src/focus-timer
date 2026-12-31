// The data model from SPEC 5.5.
export type InterruptionKind = "self" | "external";

export interface Interruption {
  at: number; // epoch ms
  kind: InterruptionKind;
}

export interface SessionRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  plannedMinutes: number;
  outcome: "completed" | "abandoned";
  interruptions: Interruption[];
}

export type BreakPhase = "shortBreak" | "longBreak";
export type RunningPhase = "focus" | BreakPhase;

export interface ActivePhase {
  sessionId: string;
  startedAt: number;
  endsAt: number;
  plannedMinutes: number;
  interruptions: Interruption[];
}

export type TimerState =
  | { status: "idle"; next: RunningPhase; since: number }
  | ({ status: "running"; phase: RunningPhase } & ActivePhase)
  | ({ status: "needsReview"; phase: "focus" } & ActivePhase);

export interface Lengths {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

// The notification setting is the Chrome permission, so it is not stored (SPEC 4.5).
export interface Settings extends Lengths {
  sound: boolean;
}

export interface StoredData {
  schemaVersion: 1;
  consent: { version: number; acceptedAt: number } | null;
  settings: Settings;
  timer: TimerState;
  cycle: { completed: number; localDate: string };
  sessions: SessionRecord[];
}
