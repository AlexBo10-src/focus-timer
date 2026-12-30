import { expect, it } from "vitest";
import { localDate } from "./localDate.ts";

const at = (iso: string) => localDate(Date.parse(iso));

// Tests run in New York time (vite.config.ts).
it("changes at local midnight, not UTC midnight", () => {
  expect(at("2026-01-10T04:59:59Z")).toBe("2026-01-09");
  expect(at("2026-01-10T05:00:00Z")).toBe("2026-01-10");
});

it("follows daylight saving", () => {
  expect(at("2026-03-08T04:59:59Z")).toBe("2026-03-07"); // UTC-5
  expect(at("2026-03-09T03:59:59Z")).toBe("2026-03-08"); // UTC-4
  expect(at("2026-03-09T04:00:00Z")).toBe("2026-03-09");
});
