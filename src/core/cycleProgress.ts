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
  return {
    phase,
    done: startsNewCycle ? 0 : cycle.completed,
    total: settings.sessionsBeforeLongBreak,
  };
}
