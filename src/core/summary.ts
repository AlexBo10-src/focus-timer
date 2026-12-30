import { localDate } from "./localDate.ts";
import type { SessionRecord } from "./types.ts";

export interface Totals {
  completed: number;
  abandoned: number;
  interruptions: number;
  self: number;
  external: number;
}

const DAYS_BEFORE_TODAY = 6;

// Compares local dates, not hours, because a day can have 23 or 25 hours.
export function summarize(
  sessions: SessionRecord[],
  now: number,
): { today: Totals; lastSevenDays: Totals } {
  const today = localDate(now);
  const first = new Date(now);
  first.setHours(12, 0, 0, 0); // Noon exists on every day, unlike midnight.
  first.setDate(first.getDate() - DAYS_BEFORE_TODAY);
  const firstDate = localDate(first.getTime());

  const recent = sessions
    .map((session) => ({ session, date: localDate(session.startedAt) }))
    .filter(({ date }) => date >= firstDate && date <= today);
  return {
    today: addUp(recent.filter(({ date }) => date === today).map(({ session }) => session)),
    lastSevenDays: addUp(recent.map(({ session }) => session)),
  };
}

function addUp(sessions: SessionRecord[]): Totals {
  const completed = sessions.filter(({ outcome }) => outcome === "completed").length;
  const interruptions = sessions.flatMap((session) => session.interruptions);
  const self = interruptions.filter(({ kind }) => kind === "self").length;
  return {
    completed,
    abandoned: sessions.length - completed,
    interruptions: interruptions.length,
    self,
    external: interruptions.length - self,
  };
}
