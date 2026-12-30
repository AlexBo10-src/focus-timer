import { expect, it } from "vitest";
import { formatCountdown } from "./formatCountdown.ts";

it.each([
  [90 * 60_000, "90:00"],
  [61_000, "1:01"],
  [1, "0:01"],
  [0, "0:00"],
  [-5000, "0:00"],
])("formats %i ms as %s", (remaining, text) => {
  expect(formatCountdown(remaining)).toBe(text);
});
