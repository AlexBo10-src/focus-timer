import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createSound, SOUND_FILE } from "./sound.ts";

it("has the sound that the script creates", () => {
  const file = readFileSync(SOUND_FILE);
  const expected = createSound();
  expect(file.length).toBe(expected.length);
  expect(file.subarray(0, 44).equals(expected.subarray(0, 44))).toBe(true);
  for (let at = 44; at < file.length; at += 2) {
    // Another processor can round a sample differently by 1.
    if (Math.abs(file.readInt16LE(at) - expected.readInt16LE(at)) > 1) {
      throw new Error(`Different sample at byte ${at}. Run "npm run sound".`);
    }
  }
});
