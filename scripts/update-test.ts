// Tests the update from the last tagged version to the build in dist (npm run test:update).
// Uses a temporary Chrome profile and temporary folders, and deletes them after.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { StoredData } from "../src/core/types.ts";
import { findFastBuildFiles } from "./check-build.ts";
import { type Browser, type Page, withChrome } from "./store/chrome.ts";

const NEW_BUILD = "dist";
const MINUTE = 60_000;

interface State {
  version: string;
  permissions: string[];
  alarms: string[];
  badge: string;
  data: StoredData;
}

const newManifest = readManifest(NEW_BUILD);
const tag = process.argv[2] ?? lastTagBefore(newManifest.version);
assert.deepEqual(findFastBuildFiles(NEW_BUILD), [], "dist is a fast test build");

const folder = mkdtempSync(join(tmpdir(), "update-test-"));
try {
  const oldBuild = buildTag(tag);
  await withChrome((browser) => testUpdate(browser, oldBuild));
  console.log("Update test passed.");
} finally {
  rmSync(folder, { recursive: true, force: true });
}

async function testUpdate(browser: Browser, oldBuild: string): Promise<void> {
  const installed = join(folder, "installed");
  cpSync(oldBuild, installed, { recursive: true });
  const id = await browser.loadExtension(installed);
  const openPopup = () => browser.open(`chrome-extension://${id}/popup.html`);

  const oldPopup = await openPopup();
  await startSession(oldPopup);
  const before = await readState(oldPopup);
  assert.equal(`v${before.version}`, tag);
  assert.equal(before.data.timer.status, "running");
  await assertWorkerRuns(browser, id, oldBuild);
  pass(`${before.version} is running a session with an interruption, and its worker is confirmed`);

  rmSync(installed, { recursive: true });
  cpSync(NEW_BUILD, installed, { recursive: true });
  // Replacing the files does not replace the worker. This also proves that the check sees it.
  await assertWorkerRuns(browser, id, oldBuild);
  await assert.rejects(assertWorkerRuns(browser, id, NEW_BUILD), /runs another background.js/);
  assert.equal(await browser.loadExtension(installed), id);
  const popup = await openPopup();
  // Before comparing any data, because the old worker would keep it unchanged too.
  await assertWorkerRuns(browser, id, NEW_BUILD);
  pass(`the worker runs the code of ${newManifest.version}, compared file by file`);

  const after = await readState(popup);
  assert.equal(after.version, newManifest.version);
  assert.deepEqual(after.data, before.data);
  pass("the sessions, timer, interruption, cycle, settings, and consent are identical");
  assert.deepEqual(after.alarms, before.alarms);
  assert.equal(after.badge, before.badge);
  pass("the alarms and the badge continue");
  assert.deepEqual(after.permissions, [...newManifest.permissions].sort());
  pass(`the granted permissions are only the required ones: ${after.permissions.join(", ")}`);

  assert.deepEqual(await readWarnings(popup, newManifest), []);
  const required = { ...newManifest, permissions: ["notifications"], optional_permissions: [] };
  assert.equal((await readWarnings(popup, required)).length, 1, "the check finds no warning");
  pass("Chrome has no permission warning for the new manifest");

  await finishSession(popup, before.data);
  pass("the session that the old version started ends once, with the sound");
}

// Two old sessions, a cycle in progress, and a running session with one interruption.
async function startSession(popup: Page): Promise<void> {
  await popup.evaluate(`(async () => {
    const send = async (message) => {
      const reply = await chrome.runtime.sendMessage(message);
      if (!reply.ok) throw new Error(message.type + " was rejected");
    };
    await send({ type: "acceptDisclosure", version: 1 });
    const { data } = await chrome.storage.local.get("data");
    const session = (id, startedAt, outcome) => ({
      id, startedAt, endedAt: startedAt + 25 * ${MINUTE}, plannedMinutes: 25, outcome,
      interruptions: [{ at: startedAt + 1, kind: "external" }],
    });
    data.sessions = [
      session("one", Date.now() - 100 * ${MINUTE}, "completed"),
      session("two", Date.now() - 50 * ${MINUTE}, "abandoned"),
    ];
    data.cycle.completed = 1;
    await chrome.storage.local.set({ data });
    await send({ type: "start", phase: "focus" });
    const { sessionId } = (await chrome.storage.local.get("data")).data.timer;
    await send({ type: "logInterruption", sessionId, kind: "self" });
  })()`);
}

function readState(page: Page): Promise<State> {
  return page.evaluate<State>(`(async () => ({
    version: chrome.runtime.getManifest().version,
    permissions: (await chrome.permissions.getAll()).permissions.sort(),
    alarms: (await chrome.alarms.getAll()).map(({ name }) => name).sort(),
    badge: await chrome.action.getBadgeText({}),
    data: (await chrome.storage.local.get("data")).data,
  }))()`);
}

// Compares the code that Chrome is running, not the files in the folder.
async function assertWorkerRuns(browser: Browser, id: string, build: string): Promise<void> {
  const running = await browser.readWorkerCode(id);
  assert.ok(running.has("background.js"), "the worker has no code");
  for (const [file, code] of running) {
    assert.ok(code === readFileSync(join(build, file), "utf8"), `the worker runs another ${file}`);
  }
}

function readWarnings(page: Page, manifest: object): Promise<string[]> {
  // The names in the manifest need the translations of the package, so replace them.
  const text = JSON.stringify({ ...manifest, name: "x", description: "x", default_locale: undefined });
  return page.evaluate(
    `chrome.management.getPermissionWarningsByManifest(${JSON.stringify(text)})`,
  );
}

// Moves the end of the session to now, so the test does not wait 25 minutes.
async function finishSession(popup: Page, before: StoredData): Promise<void> {
  const { sounds, data } = await popup.evaluate<{ sounds: number[]; data: StoredData }>(`(async () => {
    const countSounds = async () =>
      (await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] })).length;
    const { data } = await chrome.storage.local.get("data");
    data.timer.endsAt = Date.now();
    await chrome.storage.local.set({ data });
    await chrome.runtime.sendMessage({ type: "sync" });
    const sounds = [await countSounds()];
    await new Promise((resolve) => setTimeout(resolve, 3000));
    sounds.push(await countSounds());
    return { sounds, data: (await chrome.storage.local.get("data")).data };
  })()`);
  assert.deepEqual(sounds, [1, 0], "the sound page did not open and close");
  assert.equal(data.sessions.length, before.sessions.length + 1);
  assert.deepEqual(data.sessions.slice(0, -1), before.sessions);
  assert.equal(data.sessions.at(-1)?.outcome, "completed");
  assert.equal(data.sessions.at(-1)?.interruptions.length, 1);
  assert.equal(data.cycle.completed, before.cycle.completed + 1);
  assert.deepEqual(data.settings, { ...before.settings, sound: true });
  assert.deepEqual(data.consent, before.consent);
}

// Uses the source and the exact dependencies of the tag, without touching this folder.
function buildTag(name: string): string {
  const source = join(folder, "source");
  mkdirSync(source);
  const archive = execFileSync("git", ["archive", name], { maxBuffer: 100 * 1024 * 1024 });
  execFileSync("tar", ["-x", "-C", source], { input: archive });
  const npm = (...args: string[]) => execFileSync("npm", args, { cwd: source, stdio: "pipe" });
  npm("ci", "--prefer-offline", "--no-audit", "--no-fund");
  npm("run", "build");
  pass(`built ${name} from its tag`);
  return join(source, "dist");
}

function lastTagBefore(version: string): string {
  const tags = execFileSync("git", ["tag", "--list", "v*", "--sort=-v:refname"], { encoding: "utf8" });
  const name = tags.split("\n").find((line) => line && line !== `v${version}`);
  if (!name) throw new Error("There is no earlier tag. Run git fetch --tags.");
  return name;
}

function readManifest(build: string) {
  return JSON.parse(readFileSync(join(build, "manifest.json"), "utf8")) as {
    version: string;
    permissions: string[];
  };
}

function pass(text: string): void {
  console.log(`✓ ${text}`);
}
