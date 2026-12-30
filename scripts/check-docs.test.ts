import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { PRIVACY_POLICY_URL } from "../src/links.ts";

const SITE = "https://alexbo10-src.github.io/focus-timer/";
const files = readdirSync("docs", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));

it("has a page at the address that the extension opens", () => {
  expect(PRIVACY_POLICY_URL.startsWith(SITE)).toBe(true);
  const page = join("docs", PRIVACY_POLICY_URL.slice(SITE.length), "index.html");
  expect(readFileSync(page, "utf8")).toContain("<h1>Focus Culprit privacy policy</h1>");
});

it.each(files)("has no email address in %s", (file) => {
  expect(readFileSync(file, "utf8")).not.toMatch(/mailto:|[\w.+-]+(@|&#64;|&commat;)[\w-]+\./i);
});
