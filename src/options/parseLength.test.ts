import { expect, it } from "vitest";
import { isValidLength } from "../core/settings.ts";
import { parseLength } from "./parseLength.ts";

it.each([
  ["25", true],
  ["1", true],
  ["", false],
  [" ", false],
  ["0", false],
  ["2.5", false],
  ["-5", false],
  ["abc", false],
])('checks the text "%s" for focus', (text, valid) => {
  expect(isValidLength("focusMinutes", parseLength(text))).toBe(valid);
});
