import { expect, it } from "vitest";
import { nextNotice, NO_NOTICE, type NoticeEvent } from "./notificationNotice.ts";

const after = (...events: NoticeEvent[]) => events.reduce(nextNotice, NO_NOTICE).notice;
const REMOVED = { type: "removed", dataExists: true } as const;
const GRANTED = { type: "answered", granted: true } as const;

it("says that Chrome removed the permission when the change came from outside", () => {
  expect(after(REMOVED)).toBe("notificationRemoved");
  expect(after({ type: "asked" }, GRANTED, REMOVED)).toBe("notificationRemoved");
});

it("does not say it after the user clears the box", () => {
  expect(after({ type: "turnedOff" }, REMOVED)).toBeNull();
});

it('does not say it after "Delete all data"', () => {
  expect(after({ type: "removed", dataExists: false })).toBeNull();
});

it("says it again if the box was cleared, selected, and then the permission was removed", () => {
  expect(after({ type: "turnedOff" }, REMOVED, { type: "asked" }, GRANTED, REMOVED)).toBe(
    "notificationRemoved",
  );
  // Without the removal event, selecting the box again is enough.
  expect(after({ type: "turnedOff" }, GRANTED, REMOVED)).toBe("notificationRemoved");
});

it("explains a failed attempt to turn it off, and a later removal from outside", () => {
  expect(after({ type: "turnedOff" }, { type: "turnOffFailed" })).toBe("notificationRemoveFailed");
  expect(after({ type: "turnedOff" }, { type: "turnOffFailed" }, REMOVED)).toBe(
    "notificationRemoved",
  );
});

it("explains a denial and a failed request, until the user tries again", () => {
  const denied: NoticeEvent = { type: "answered", granted: false };
  expect(after({ type: "asked" }, denied)).toBe("notificationDenied");
  expect(after({ type: "asked" }, { type: "askFailed" })).toBe("notificationRequestFailed");
  expect(after({ type: "asked" }, denied, { type: "asked" })).toBeNull();
  expect(after({ type: "asked" }, denied, GRANTED)).toBeNull();
});

it("tells the result of the test, and forgets it when the box is cleared", () => {
  expect(after({ type: "tested", shown: true })).toBe("notificationTestSent");
  expect(after({ type: "tested", shown: false })).toBe("notificationTestFailed");
  expect(after({ type: "tested", shown: true }, { type: "turnedOff" }, REMOVED)).toBeNull();
});
