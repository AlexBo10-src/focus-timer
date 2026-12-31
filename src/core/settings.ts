import type { Lengths, Settings, StoredData } from "./types.ts";

// The limits from SPEC 4.7, in minutes, except the last one.
export const LENGTH_LIMITS: Record<keyof Lengths, { min: number; max: number }> = {
  focusMinutes: { min: 1, max: 90 },
  shortBreakMinutes: { min: 1, max: 30 },
  longBreakMinutes: { min: 1, max: 60 },
  sessionsBeforeLongBreak: { min: 2, max: 8 },
};

const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
  sound: true,
};

// Short durations for manual tests. The production build removes them.
const FAST_SETTINGS: Settings = {
  focusMinutes: 2,
  shortBreakMinutes: 1,
  longBreakMinutes: 2,
  sessionsBeforeLongBreak: 4,
  sound: true,
};

export const INITIAL_SETTINGS = __FAST_BUILD__ ? FAST_SETTINGS : DEFAULT_SETTINGS;

export function isValidLength(key: keyof Lengths, value: number): boolean {
  const { min, max } = LENGTH_LIMITS[key];
  return Number.isInteger(value) && value >= min && value <= max;
}

// Returns only the known numbers, or null if any of them is missing or not valid.
export function validLengths(lengths: Lengths): Lengths | null {
  const { focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak } = lengths;
  const known = { focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsBeforeLongBreak };
  const keys = Object.keys(LENGTH_LIMITS) as (keyof Lengths)[];
  return keys.every((key) => isValidLength(key, known[key])) ? known : null;
}

// Data saved by 0.4.0 has no sound setting (SPEC 5.5).
export function addMissingSettings(data: StoredData): StoredData {
  if (typeof data.settings.sound === "boolean") return data;
  return { ...data, settings: { ...data.settings, sound: DEFAULT_SETTINGS.sound } };
}
