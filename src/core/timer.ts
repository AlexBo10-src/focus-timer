// Timer rules from SPEC section 4. Pure functions: no Chrome APIs, and the time is an argument.
// A function that has nothing to change returns the same object it received.
import type { Command } from "../messages.ts";
import { localDate } from "./localDate.ts";
import { INITIAL_SETTINGS } from "./settings.ts";
import type {
  ActivePhase,
  RunningPhase,
  SessionRecord,
  Settings,
  StoredData,
} from "./types.ts";

export const MINUTE_MS = 60_000;
const LATE_LIMIT_MS = 2 * MINUTE_MS;
export const RETENTION_MS = 90 * 24 * 60 * MINUTE_MS;

export function createInitialData(now: number): StoredData {
  return {
    schemaVersion: 1,
    consent: null,
    settings: INITIAL_SETTINGS,
    timer: { status: "idle", next: "focus", since: now },
    cycle: { completed: 0, localDate: localDate(now) },
    sessions: [],
  };
}

export function reconcile(data: StoredData, now: number): StoredData {
  return dropOldSuggestion(deleteExpired(endOverduePhase(data, now), now), now);
}

// Deletes everything about sessions that started more than 90 days ago, including one
// that still waits for review.
export function deleteExpired(data: StoredData, now: number): StoredData {
  const oldestAllowed = now - RETENTION_MS;
  const { timer } = data;
  const sessions = data.sessions.filter(({ startedAt }) => startedAt >= oldestAllowed);
  const timerExpired = timer.status !== "idle" && timer.startedAt < oldestAllowed;
  if (!timerExpired && sessions.length === data.sessions.length) return data;
  return {
    ...data,
    sessions,
    timer: timerExpired ? { status: "idle", next: "focus", since: timer.endsAt } : timer,
  };
}

// Returns null when the command does not match the current state.
// Call reconcile before, so the state is current, and after, to apply the new-day rule.
export function applyCommand(
  data: StoredData,
  command: Command,
  now: number,
  newSessionId: string,
): StoredData | null {
  const { timer } = data;

  if (command.type === "start") {
    return timer.status === "idle" && timer.next === command.phase
      ? startPhase(data, command.phase, now, newSessionId)
      : null;
  }
  if (command.type === "skipSuggestedBreak") {
    return timer.status === "idle" && timer.next === command.phase
      ? leaveBreak(data, command.phase, now)
      : null;
  }

  if (timer.status === "idle" || timer.sessionId !== command.sessionId) {
    return null;
  }
  if (command.type === "answerReview") {
    if (timer.status !== "needsReview") return null;
    return command.counts ? completeFocus(data, timer) : abandonFocus(data, timer, timer.endsAt);
  }
  if (timer.status !== "running") return null;

  if (command.type === "skipRunningBreak") {
    return timer.phase === "focus" ? null : leaveBreak(data, timer.phase, now);
  }
  if (timer.phase !== "focus") return null;

  if (command.type === "abandon") {
    return abandonFocus(data, timer, now);
  }
  const interruption = { at: now, kind: command.kind };
  return {
    ...data,
    timer: { ...timer, interruptions: [...timer.interruptions, interruption] },
  };
}

// The phase that reconcile is about to end on time, or null. Late endings are silent (SPEC 4.4).
export function phaseEndingOnTime({ timer }: StoredData, now: number): RunningPhase | null {
  if (timer.status !== "running" || now < timer.endsAt) return null;
  return now - timer.endsAt > LATE_LIMIT_MS ? null : timer.phase;
}

export function minutesRemaining(endsAt: number, now: number): number {
  return Math.ceil((endsAt - now) / MINUTE_MS);
}

export function minutesFor(phase: RunningPhase, settings: Settings): number {
  switch (phase) {
    case "focus":
      return settings.focusMinutes;
    case "shortBreak":
      return settings.shortBreakMinutes;
    case "longBreak":
      return settings.longBreakMinutes;
  }
}

function endOverduePhase(data: StoredData, now: number): StoredData {
  const { timer } = data;
  if (timer.status !== "running" || now < timer.endsAt) return data;
  if (timer.phase !== "focus") return leaveBreak(data, timer.phase, timer.endsAt);
  if (now - timer.endsAt > LATE_LIMIT_MS) {
    return { ...data, timer: { ...timer, status: "needsReview", phase: "focus" } };
  }
  return completeFocus(data, timer);
}

// A break suggested on an earlier day is no longer useful.
function dropOldSuggestion(data: StoredData, now: number): StoredData {
  const { timer } = data;
  if (timer.status !== "idle" || timer.next === "focus") return data;
  if (localDate(timer.since) >= localDate(now)) return data;
  return { ...data, timer: { ...timer, next: "focus" } };
}

function startPhase(
  data: StoredData,
  phase: RunningPhase,
  now: number,
  sessionId: string,
): StoredData {
  const plannedMinutes = minutesFor(phase, data.settings);
  const today = localDate(now);
  // Only focus sets the cycle's date. A session that crosses midnight keeps its start date.
  const isNewCycle = phase === "focus" && data.cycle.localDate !== today;
  return {
    ...data,
    cycle: isNewCycle ? { completed: 0, localDate: today } : data.cycle,
    timer: {
      status: "running",
      phase,
      sessionId,
      startedAt: now,
      endsAt: now + plannedMinutes * MINUTE_MS,
      plannedMinutes,
      interruptions: [],
    },
  };
}

// Used when a break ends and when it is skipped, before or after it starts.
function leaveBreak(data: StoredData, phase: RunningPhase, since: number): StoredData {
  return {
    ...data,
    cycle: phase === "longBreak" ? { ...data.cycle, completed: 0 } : data.cycle,
    timer: { status: "idle", next: "focus", since },
  };
}

function completeFocus(data: StoredData, session: ActivePhase): StoredData {
  const completed = data.cycle.completed + 1;
  const isLong = completed >= data.settings.sessionsBeforeLongBreak;
  return {
    ...data,
    cycle: { ...data.cycle, completed },
    timer: {
      status: "idle",
      next: isLong ? "longBreak" : "shortBreak",
      since: session.endsAt,
    },
    sessions: [...data.sessions, toRecord(session, session.endsAt, "completed")],
  };
}

function abandonFocus(data: StoredData, session: ActivePhase, endedAt: number): StoredData {
  return {
    ...data,
    timer: { status: "idle", next: "focus", since: endedAt },
    sessions: [...data.sessions, toRecord(session, endedAt, "abandoned")],
  };
}

function toRecord(
  session: ActivePhase,
  endedAt: number,
  outcome: SessionRecord["outcome"],
): SessionRecord {
  return {
    id: session.sessionId,
    startedAt: session.startedAt,
    endedAt,
    plannedMinutes: session.plannedMinutes,
    outcome,
    interruptions: session.interruptions,
  };
}
