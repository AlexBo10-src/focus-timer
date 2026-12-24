// Fails when a build contains the short test durations from `npm run build:fast`.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// The fast build shows this text in its name and in the popup.
const FAST_BUILD_MARKER = "FAST TEST";

export function findFastBuildFiles(folder: string): string[] {
  if (!existsSync(join(folder, "manifest.json"))) {
    throw new Error(`"${folder}" does not contain a build`);
  }
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => readFileSync(path, "utf8").includes(FAST_BUILD_MARKER));
}

if (import.meta.main) {
  const folder = process.argv[2] ?? "dist";
  const files = findFastBuildFiles(folder);
  if (files.length > 0) {
    console.error(`Build check failed. Fast test code found in:\n- ${files.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    console.log(`Build check passed: "${folder}" has no fast test code.`);
  }
}
