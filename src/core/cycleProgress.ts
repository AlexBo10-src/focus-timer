import { localDate } from "./localDate.ts";
import type { StoredData } from "./types.ts";

export interface CycleProgress {
  phase: "focus" | "shortBreak" | "longBreak";
  done: number; // completed sessions in this cycle
  total: number;
}

export function cycleProgress(
  { timer, cycle, settings }: Pick<StoredData, "timer" | "cycle" | "settings">,
  now: number,
): CycleProgress {
  const phase = timer.status === "idle" ? timer.next : timer.phase;
  // Starting focus on a new day starts a new cycle. Show that before the click.
  const startsNewCycle =
    timer.status === "idle" && phase === "focus" && cycle.localDate !== localDate(now);
  if (phase === "longBreak") {
    // Already earned, so a new number of sessions does not change it.
    return { phase, done: cycle.completed, total: cycle.completed };
  }
  const total = settings.sessionsBeforeLongBreak;
  // If the number was lowered during the cycle, the next session is the last one.
  const done = startsNewCycle ? 0 : Math.min(cycle.completed, total - 1);
  return { phase, done, total };
}
