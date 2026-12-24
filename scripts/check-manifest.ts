// Fails when the built manifest differs from scripts/approved-manifest.json.
import { readFileSync } from "node:fs";

export const CHECKED_KEYS = [
  "permissions",
  "optional_permissions",
  "host_permissions",
  "optional_host_permissions",
  "content_scripts",
] as const;

type JsonObject = Record<string, unknown>;

// A key missing from the manifest means the same as an empty list.
function readEntries(source: JsonObject, key: string): string[] {
  const value = source[key] ?? [];
  if (!Array.isArray(value)) {
    throw new Error(`"${key}" must be a list`);
  }
  return value.map((entry) => JSON.stringify(entry));
}

export function findDifferences(manifest: JsonObject, approved: JsonObject): string[] {
  return CHECKED_KEYS.flatMap((key) => {
    const actual = readEntries(manifest, key);
    const expected = readEntries(approved, key);
    return [
      ...actual
        .filter((entry) => !expected.includes(entry))
        .map((entry) => `${key}: ${entry} is not approved`),
      ...expected
        .filter((entry) => !actual.includes(entry))
        .map((entry) => `${key}: ${entry} is approved but missing from the manifest`),
    ];
  });
}

function readJson(path: string): JsonObject {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as JsonObject;
}

if (import.meta.main) {
  const differences = findDifferences(
    readJson("../dist/manifest.json"),
    readJson("./approved-manifest.json"),
  );
  if (differences.length > 0) {
    console.error("Permission check failed:");
    for (const difference of differences) {
      console.error(`- ${difference}`);
    }
    process.exitCode = 1;
  } else {
    console.log("Permission check passed: the built manifest matches the approved list.");
  }
}
