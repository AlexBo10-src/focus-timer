import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { findFastBuildFiles } from "./check-build.ts";

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "check-build-"));
  writeFileSync(join(folder, "manifest.json"), "{}");
});

afterEach(() => rmSync(folder, { recursive: true }));

it("accepts a build without test code", () => {
  expect(findFastBuildFiles(folder)).toEqual([]);
});

it("finds test code in nested folders", () => {
  const file = join(folder, "assets", "popup.js");
  mkdirSync(join(folder, "assets"));
  writeFileSync(file, 'const banner="FAST TEST: 2 min focus"');
  expect(findFastBuildFiles(folder)).toEqual([file]);
});

it("rejects a folder without a build", () => {
  expect(() => findFastBuildFiles(join(folder, "missing"))).toThrow("does not contain a build");
});
