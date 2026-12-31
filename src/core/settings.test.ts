import { expect, it } from "vitest";
import { addMissingSettings, INITIAL_SETTINGS, LENGTH_LIMITS, validLengths } from "./settings.ts";
import { createInitialData } from "./timer.ts";
import type { Lengths } from "./types.ts";

const VALID: Lengths = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};
const LIMITS = Object.entries(LENGTH_LIMITS) as [keyof Lengths, { min: number; max: number }][];

it.each(LIMITS)("accepts %s only inside its limits", (key, { min, max }) => {
  const accepts = (value: unknown) => validLengths({ ...VALID, [key]: value } as Lengths) !== null;
  expect([min - 1, min, max, max + 1].map(accepts)).toEqual([false, true, true, false]);
  expect([min + 0.5, NaN, Infinity, String(min), null, undefined].some(accepts)).toBe(false);
});

it("keeps only the known numbers", () => {
  expect(validLengths({ ...VALID, sound: false } as Lengths)).toEqual(VALID);
});

it("matches the limits in the SPEC", () => {
  expect(LENGTH_LIMITS).toEqual({
    focusMinutes: { min: 1, max: 90 },
    shortBreakMinutes: { min: 1, max: 30 },
    longBreakMinutes: { min: 1, max: 60 },
    sessionsBeforeLongBreak: { min: 2, max: 8 },
  });
  expect(INITIAL_SETTINGS).toEqual({ ...VALID, sound: true });
});

it("adds the sound to old data, and never replaces the saved choice", () => {
  const data = createInitialData(0);
  expect(addMissingSettings({ ...data, settings: VALID as typeof data.settings })).toEqual(data);
  const off = { ...data, settings: { ...data.settings, sound: false } };
  expect(addMissingSettings(off)).toBe(off);
});
