// Creates the Chrome Web Store images from the real pages of the production build.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SessionRecord, StoredData, TimerState } from "../../src/core/types.ts";
import { findFastBuildFiles } from "../check-build.ts";
import { type Page, withChrome } from "./chrome.ts";

const BUILD = "dist";
const OUTPUT = "store/images";
const WIDTHS = { popup: 380, options: 460 };
const MAX_HEIGHT = 704;
const MAX_SCALE = 1.7;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

interface Screenshot {
  file: string;
  title: string;
  text: string;
  page?: keyof typeof WIDTHS; // popup if missing
  // Without data, the popup shows the first-run screen.
  data?: (now: number) => Pick<StoredData, "timer" | "cycle" | "sessions">;
}

const SCREENSHOTS: Screenshot[] = [
  {
    file: "1-focus.png",
    title: "Log what interrupts you",
    text: "One click. The timer keeps running.",
    data: (now) =>
      sample(now, 0, {
        status: "running",
        phase: "focus",
        sessionId: "sample",
        startedAt: now - 7.3 * MINUTE,
        endsAt: now + 17.7 * MINUTE,
        plannedMinutes: 25,
        interruptions: interruptions(now, 2, 1),
      }),
  },
  {
    file: "2-summary.png",
    title: "Find the culprit",
    text: "Compare today with the last 7 days.",
    data: (now) => sample(now, 2, { status: "idle", next: "focus", since: now }, history(now, 2)),
  },
  {
    file: "3-settings.png",
    title: "Set your own rhythm",
    text: "Your lengths, a sound, and an optional notification.",
    page: "options",
    data: (now) => sample(now, 0, { status: "idle", next: "focus", since: now }),
  },
  {
    file: "4-review.png",
    title: "You decide what counts",
    text: "If your computer was asleep, it asks you.",
    data: (now) =>
      sample(
        now,
        2,
        {
          status: "needsReview",
          phase: "focus",
          sessionId: "sample",
          startedAt: now - 65 * MINUTE,
          endsAt: now - 40 * MINUTE,
          plannedMinutes: 25,
          interruptions: [],
        },
        history(now, 2),
      ),
  },
  {
    file: "5-privacy.png",
    title: "Your data stays with you",
    text: "Nothing is saved until you agree.",
  },
];

if (findFastBuildFiles(BUILD).length > 0) {
  throw new Error(`"${BUILD}" is a fast test build`);
}
mkdirSync(OUTPUT, { recursive: true });

await withChrome(async (browser) => {
  const extension = await browser.loadExtension(resolve(BUILD));
  const open = (page: keyof typeof WIDTHS) =>
    browser.open(`chrome-extension://${extension}/${page}.html`, WIDTHS[page]);
  const pages = { popup: await open("popup"), options: await open("options") };
  const canvas = await browser.open("about:blank");
  for (const screenshot of SCREENSHOTS) {
    const name = screenshot.page ?? "popup";
    await showSample(pages[name], screenshot);
    const html = screenshotHtml(screenshot, await capturePage(pages[name], WIDTHS[name]));
    await canvas.setHtml(html);
    const image = await canvas.capture({ width: 1280, height: 800 });
    writeFileSync(`${OUTPUT}/${screenshot.file}`, image);
  }
  await canvas.setHtml(promoHtml());
  const promo = await canvas.capture({ width: 440, height: 280 });
  writeFileSync(`${OUTPUT}/promo-440x280.png`, promo);
});

// Accepts the notice as a user would, then replaces the data of this temporary profile.
async function showSample(page: Page, { data }: Screenshot): Promise<void> {
  await page.evaluate(`chrome.runtime.sendMessage({ type: "deleteAll" })`);
  if (data) {
    await page.evaluate(`(async () => {
      await chrome.runtime.sendMessage({ type: "acceptDisclosure", version: 1 });
      const { data } = await chrome.storage.local.get("data");
      await chrome.storage.local.set({ data: { ...data, ...${JSON.stringify(data(Date.now()))} } });
    })()`);
  }
  await page.reload();
}

interface Capture {
  source: string;
  width: number;
}

// Captures at the final size, so the image is never enlarged.
async function capturePage(page: Page, width: number): Promise<Capture> {
  const height = await page.evaluate<number>(
    "Math.ceil(document.documentElement.getBoundingClientRect().height)",
  );
  const text = await page.evaluate<string>("document.body.innerText");
  if (text.includes("FAST TEST")) throw new Error("The page shows the fast test label");
  const scale = Math.min(MAX_SCALE, MAX_HEIGHT / height);
  const png = await page.capture({ width, height, scale });
  return { source: `data:image/png;base64,${png.toString("base64")}`, width: width * scale };
}

function sample(
  now: number,
  completed: number,
  timer: TimerState,
  sessions: SessionRecord[] = [],
) {
  const date = new Date(now);
  const localDate = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return { timer, sessions, cycle: { completed, localDate } };
}

// Sessions of today start just before `now`, so this also works soon after midnight.
function history(now: number, completedToday: number): SessionRecord[] {
  const session = (
    startedAt: number,
    outcome: SessionRecord["outcome"],
    self: number,
    external: number,
  ): SessionRecord => ({
    id: `sample-${startedAt}`,
    startedAt,
    endedAt: startedAt + 25 * MINUTE,
    plannedMinutes: 25,
    outcome,
    interruptions: interruptions(startedAt, self, external),
  });
  const today = Array.from({ length: completedToday }, (_, index) =>
    session(now - index, "completed", index % 2, 1),
  );
  const earlier = [1, 2, 3, 4, 5, 6].flatMap((days) => [
    session(now - days * DAY, "completed", 1, days % 3),
    session(now - days * DAY + 1, days === 3 ? "abandoned" : "completed", days % 2, 1),
  ]);
  return [...today, session(now - 10, "abandoned", 1, 1), ...earlier];
}

function interruptions(at: number, self: number, external: number) {
  return [
    ...Array.from({ length: self }, () => ({ at, kind: "self" as const })),
    ...Array.from({ length: external }, () => ({ at, kind: "external" as const })),
  ];
}

function svgUrl(path: string): string {
  return `data:image/svg+xml;base64,${readFileSync(path).toString("base64")}`;
}

function screenshotHtml(
  { title, text }: Screenshot,
  page: Capture,
): string {
  return `<style>
    body { display: flex; align-items: center; width: 1280px; height: 800px; margin: 0;
      background: linear-gradient(135deg, #0f766e, #134e4a); color: #fff;
      font-family: system-ui, sans-serif }
    .caption { flex: 1; padding: 0 40px 0 56px }
    .caption img { width: 112px; margin-left: -14px }
    h1 { margin: 16px 0; font-size: 56px; line-height: 1.1; text-wrap: balance }
    p { margin: 0; font-size: 28px; line-height: 1.35; text-wrap: balance }
    .page { width: ${page.width}px; margin-right: 48px; border-radius: 14px;
      box-shadow: 0 16px 48px rgb(0 0 0 / 40%) }
  </style>
  <div class="caption"><img src="${svgUrl("icons/icon.svg")}"><h1>${title}</h1><p>${text}</p></div>
  <img class="page" src="${page.source}">`;
}

// No text, as Google recommends: only the mask, enlarged from the icon.
function promoHtml(): string {
  const mask = readFileSync("icons/icon.svg", "utf8")
    .replace(/<rect[^>]*>/, "")
    .replace('viewBox="0 0 128 128"', 'viewBox="9 28.5 110 70"');
  return `<style>
    body { margin: 0; background: linear-gradient(135deg, #14b8a6, #0f766e) }
    svg { display: block; width: 440px; height: 280px }
  </style>${mask}`;
}
