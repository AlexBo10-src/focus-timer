import { describe, expect, it } from "vitest";
import { DISCLOSURE_VERSION, processMessage } from "./consent.ts";
import { createInitialData, RETENTION_MS } from "./timer.ts";
import type { SessionRecord, StoredData } from "./types.ts";

const NOW = new Date(2026, 6, 10, 12).getTime();
const OLDER = { version: DISCLOSURE_VERSION - 1, acceptedAt: 1 };
const accept = (version: number) => ({ type: "acceptDisclosure", version }) as const;
const session = (startedAt: number): SessionRecord => ({
  id: String(startedAt),
  startedAt,
  endedAt: startedAt + 1,
  plannedMinutes: 25,
  outcome: "completed",
  interruptions: [],
});
const withOlderConsent = (sessions: SessionRecord[]): StoredData => ({
  ...createInitialData(NOW),
  consent: OLDER,
  sessions,
});

it.each([DISCLOSURE_VERSION - 1, DISCLOSURE_VERSION + 1])("rejects version %i", (version) => {
  expect(processMessage(undefined, accept(version), NOW, "s1")).toEqual({
    data: undefined,
    accepted: false,
  });
});

describe("after the disclosure changes", () => {
  it("keeps the data but rejects commands", () => {
    const data = withOlderConsent([session(NOW - 1)]);
    const result = processMessage(data, { type: "start", phase: "focus" }, NOW, "s1");
    expect(result).toEqual({ data, accepted: false });
    expect(result.data).toBe(data);
  });

  it("still deletes sessions after 90 days", () => {
    const recent = session(NOW - RETENTION_MS);
    const data = withOlderConsent([session(NOW - RETENTION_MS - 1), recent]);
    expect(processMessage(data, { type: "sync" }, NOW, "s1").data?.sessions).toEqual([recent]);
  });

  it("keeps the sessions when the new version is accepted", () => {
    const data = withOlderConsent([session(NOW - 1)]);
    expect(processMessage(data, accept(DISCLOSURE_VERSION), NOW, "s1").data).toEqual({
      ...data,
      consent: { version: DISCLOSURE_VERSION, acceptedAt: NOW },
    });
  });
});
