// Creates the PNG icons from the SVG files in icons/, and a preview that is not committed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { withChrome } from "./chrome.ts";

const SIZES = [16, 32, 48, 128];
const SMALL_LIMIT = 32;
const PREVIEW_FOLDER = "screenshots";

const toDataUrl = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

await withChrome(async (browser) => {
  const page = await browser.open("about:blank");
  const images = new Map<number, string>();
  for (const size of SIZES) {
    const source = toSvgUrl(size <= SMALL_LIMIT ? "icons/icon-small.svg" : "icons/icon.svg");
    await page.setHtml(
      `<body style="margin:0"><img src="${source}" style="display:block;width:${size}px;height:${size}px">`,
    );
    const png = await page.capture({ width: size, height: size }, true);
    writeFileSync(`public/icons/icon-${size}.png`, png);
    images.set(size, toDataUrl(png));
  }

  await page.setHtml(previewHtml((size) => images.get(size) ?? ""));
  mkdirSync(PREVIEW_FOLDER, { recursive: true });
  const preview = await page.capture({ width: 1000, height: 530, scale: 2 });
  writeFileSync(`${PREVIEW_FOLDER}/icon-preview.png`, preview);
});

function toSvgUrl(path: string): string {
  return `data:image/svg+xml;base64,${readFileSync(path).toString("base64")}`;
}

function previewHtml(image: (size: number) => string): string {
  // Chromium's icon_with_badge_image_source.cc: a 16 px icon centered in 28 px, and a badge
  // 14 px high at the bottom right with 1 px cleared around it.
  const button = (source: string, background: string, badge: string) => `
    <span class="button"><img src="${source}">${
      badge &&
      `<i style="background:${badge === "5" ? "#146c2e" : "#0b57d0"};outline-color:${background}">${badge}</i>`
    }</span>`;
  const toolbars = [
    ["Light toolbar", "#ffffff"],
    ["Dark toolbar", "#35363a"],
  ].map(([label = "", color = ""]) => {
    const row = (size: number) =>
      ["", "25", "5"].map((badge) => button(image(size), color, badge)).join("");
    return `<section style="background:${color};color:${color === "#ffffff" ? "#1f2328" : "#ffffff"}">
      <h2>${label}</h2>
      <div class="sizes">${[...SIZES].reverse().map((size) => `<img src="${image(size)}">`).join("")}</div>
      <p>Normal screen: 16 px, enlarged 5 times</p><div class="zoom pixels">${row(16)}</div>
      <p>High-resolution screen: 32 px, enlarged 5 times</p><div class="zoom">${row(32)}</div>
    </section>`;
  });
  return `<style>
    body { display: flex; margin: 0; font: 13px system-ui, sans-serif }
    section { width: 500px; height: 530px; padding: 16px; box-sizing: border-box }
    h2 { margin: 0 0 8px; font-size: 16px }
    p { margin: 14px 0 0 }
    .sizes { display: flex; gap: 20px; align-items: center }
    .zoom { zoom: 5; display: flex }
    .pixels img { image-rendering: pixelated }
    .button { position: relative; width: 28px; height: 28px }
    .button img { position: absolute; left: 6px; top: 6px; width: 16px; height: 16px }
    .button i { position: absolute; right: 0; bottom: 0; min-width: 14px; height: 14px; padding: 0 2px;
      box-sizing: border-box; border-radius: 4px; outline: 1px solid; color: #fff;
      font: 500 11px/14px system-ui, sans-serif; text-align: center }
  </style>${toolbars.join("")}`;
}
