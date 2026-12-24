import type { Settings } from "./types.ts";

const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

// Short durations for manual tests. The production build removes them.
const FAST_SETTINGS: Settings = {
  focusMinutes: 2,
  shortBreakMinutes: 1,
  longBreakMinutes: 1,
  sessionsBeforeLongBreak: 4,
};

export const INITIAL_SETTINGS = __FAST_BUILD__ ? FAST_SETTINGS : DEFAULT_SETTINGS;
