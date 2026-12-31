import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRIVACY_POLICY_URL } from "../src/links.ts";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const manifest = readJson("public/manifest.json");
const messages = readJson("public/_locales/en/messages.json");
const listing = readFileSync("store/listing.md", "utf8");

// Returns the first block to copy under a heading.
function field(heading: string): string {
  const section = listing.split(`### ${heading}\n`)[1]?.split("\n##")[0];
  const text = section?.match(/```text\n([\s\S]*?)\n```/)?.[1];
  if (!text) throw new Error(`"${heading}" has no text`);
  return text;
}

// A PNG file has its width and height at bytes 16 and 20, and its color type at byte 25.
function readPng(path: string) {
  const file = readFileSync(path);
  expect(file.toString("latin1", 1, 4)).toBe("PNG");
  return {
    size: `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`,
    hasAlpha: file[25] === 4 || file[25] === 6,
  };
}

describe("images", () => {
  const icons = { ...manifest.icons, ...manifest.action.default_icon } as Record<string, string>;

  it.each(Object.entries(icons))("has a transparent %s px icon", (size, path) => {
    expect(readPng(`public/${path}`)).toEqual({ size: `${size}x${size}`, hasAlpha: true });
  });

  it.each(readdirSync("store/images"))("has the right size for %s", (file) => {
    const size = file.startsWith("promo") ? "440x280" : "1280x800";
    expect(readPng(`store/images/${file}`)).toEqual({ size, hasAlpha: false });
    expect(listing).toContain(file);
  });
});

describe("listing", () => {
  it("matches the extension", () => {
    expect(field("Title")).toBe(messages.extensionName.message);
    expect(field("Summary")).toBe(messages.extensionDescription.message);
    expect(field("Privacy policy URL")).toBe(PRIVACY_POLICY_URL);
    expect(listing).toContain(`For version ${manifest.version}.`);
  });

  it("has a summary of at most 132 characters", () => {
    expect(field("Summary").length).toBeLessThanOrEqual(132);
  });

  it("justifies every permission, and no other", () => {
    const justified = [...listing.matchAll(/^### (\w+) justification$/gm)].map(([, name]) => name);
    expect(justified).toEqual([...manifest.permissions, ...manifest.optional_permissions]);
  });

  it("uses no keyword more than 5 times in the description", () => {
    const stems = ["session", "focus", "timer", "break", "interrupt", "minute", "countdown", "delet"];
    const words = field("Description").toLowerCase().match(/[a-z]{4,}/g) ?? [];
    const common = new Set(["your", "when", "what", "that", "there", "this", "with", "each"]);
    const counts = new Map<string, number>();
    for (const word of words) {
      const key = stems.find((stem) => word.startsWith(stem)) ?? word;
      if (!common.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect([...counts].filter(([, count]) => count > 5)).toEqual([]);
  });
});

it("has no email address or old name in any file of the repository", () => {
  const oldName = ["Focus", "Log"].join(" ");
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" })
    .split("\n")
    .filter((file) => file && file !== "package-lock.json");
  const found = files.filter((file) => {
    const text = readFileSync(file, "utf8");
    return text.includes(oldName) || /[\w.+-]+@[\w-]+\.(com|net|org|io|dev|mx)\b/i.test(text);
  });
  expect(found).toEqual([]);
});
