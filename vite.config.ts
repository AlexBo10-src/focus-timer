import { readFileSync, writeFileSync } from "node:fs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

// `npm run build:fast` uses this mode for manual tests with short durations.
const FAST_MODE = "fast";
const FAST_OUT_DIR = "dist-fast";

export default defineConfig(({ mode }) => {
  const isFast = mode === FAST_MODE;
  return {
    define: { __FAST_BUILD__: JSON.stringify(isFast) },
    plugins: isFast ? [renameFastBuild()] : [],
    build: {
      outDir: isFast ? FAST_OUT_DIR : "dist",
      // Vite's preload polyfill calls fetch(), which SPEC 5.6 does not allow.
      modulePreload: { polyfill: false },
      target: "chrome116",
      rollupOptions: {
        input: {
          popup: "popup.html",
          options: "options.html",
          offscreen: "offscreen.html",
          background: "src/background/index.ts",
        },
        output: {
          // The manifest needs a fixed file name for the service worker.
          entryFileNames: "[name].js",
        },
      },
    },
    test: {
      // A time zone with daylight saving, so date tests give the same result everywhere.
      env: { TZ: "America/New_York" },
    },
  };
});

function renameFastBuild(): Plugin {
  return {
    name: "rename-fast-build",
    closeBundle() {
      const path = `${FAST_OUT_DIR}/_locales/en/messages.json`;
      const messages = JSON.parse(readFileSync(path, "utf8")) as {
        extensionName: { message: string };
      };
      messages.extensionName.message += " (FAST TEST)";
      writeFileSync(path, JSON.stringify(messages, null, 2));
    },
  };
}
