import { MINUTE_MS, minutesRemaining } from "../core/timer.ts";
import type { TimerState } from "../core/types.ts";

const FOCUS_COLOR = "#0b57d0";
const BREAK_COLOR = "#146c2e";
const REVIEW_COLOR = "#8a4b00";

// Makes the alarms and the badge match the timer. null means there is no timer.
export async function applyEffects(timer: TimerState | null, now: number): Promise<void> {
  await Promise.all([syncAlarms(timer, now), updateBadge(timer, now)]);
}

async function syncAlarms(timer: TimerState | null, now: number): Promise<void> {
  const expected = new Map<string, chrome.alarms.AlarmCreateInfo>();
  if (timer?.status === "running") {
    const minutesAfterNextChange = minutesRemaining(timer.endsAt, now) - 1;
    // The names include the session, so an alarm left from another phase is never reused.
    expected.set(`phase-end:${timer.sessionId}`, { when: timer.endsAt });
    expected.set(`badge:${timer.sessionId}`, {
      when: timer.endsAt - minutesAfterNextChange * MINUTE_MS,
      periodInMinutes: 1,
    });
  }

  const current = new Set((await chrome.alarms.getAll()).map((alarm) => alarm.name));
  const leftover = [...current].filter((name) => !expected.has(name));
  // Existing alarms stay as they are: Chrome can delay an alarm that is created again.
  const missing = [...expected].filter(([name]) => !current.has(name));
  await Promise.all([
    ...leftover.map((name) => chrome.alarms.clear(name)),
    ...missing.map(([name, info]) => chrome.alarms.create(name, info)),
  ]);
}

async function updateBadge(timer: TimerState | null, now: number): Promise<void> {
  const { text, color } = describeBadge(timer, now);
  await Promise.all([
    chrome.action.setBadgeText({ text }),
    chrome.action.setBadgeBackgroundColor({ color }),
    chrome.action.setBadgeTextColor({ color: "#ffffff" }),
  ]);
}

function describeBadge(timer: TimerState | null, now: number): { text: string; color: string } {
  switch (timer?.status) {
    case undefined:
    case "idle":
      return { text: "", color: FOCUS_COLOR };
    case "needsReview":
      return { text: "?", color: REVIEW_COLOR };
    case "running":
      return {
        text: String(minutesRemaining(timer.endsAt, now)),
        color: timer.phase === "focus" ? FOCUS_COLOR : BREAK_COLOR,
      };
  }
}
