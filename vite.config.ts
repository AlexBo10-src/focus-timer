import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // Vite's preload polyfill calls fetch(), which SPEC 5.6 does not allow.
    modulePreload: { polyfill: false },
    target: "chrome116",
    rollupOptions: {
      input: {
        popup: "popup.html",
        background: "src/background/index.ts",
      },
      output: {
        // The manifest needs a fixed file name for the service worker.
        entryFileNames: "[name].js",
      },
    },
  },
});
