import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const noNetwork = "Network requests are not allowed (SPEC 5.6).";

export default defineConfig(
  globalIgnores(["dist/", "dist-fast/"]),
  js.configs.recommended,
  tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-globals": [
        "error",
        ...["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "WebTransport"].map(
          (name) => ({ name, message: noNetwork }),
        ),
      ],
      "no-restricted-properties": [
        "error",
        ...["globalThis", "window", "self"].map((object) => ({
          object,
          property: "fetch",
          message: noNetwork,
        })),
        { object: "navigator", property: "sendBeacon", message: noNetwork },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/storage.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[object.name='chrome'][property.name='storage']",
          message: "Use src/storage.ts (SPEC 5.3).",
        },
      ],
    },
  },
);
