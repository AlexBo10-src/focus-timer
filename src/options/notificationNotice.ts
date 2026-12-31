// Decides which message the notification setting shows. Pure, so it can be tested.
import type messages from "../../public/_locales/en/messages.json";

export interface NoticeState {
  notice: keyof typeof messages | null;
  // The user cleared the box, here or in another settings tab, so a removal is expected.
  turningOff: boolean;
}

export type NoticeEvent =
  | { type: "turnedOff" }
  | { type: "turnOffFailed" }
  | { type: "removed"; dataExists: boolean }
  | { type: "asked" }
  | { type: "answered"; granted: boolean }
  | { type: "askFailed" }
  | { type: "tested"; shown: boolean };

export const NO_NOTICE: NoticeState = { notice: null, turningOff: false };

export function nextNotice(state: NoticeState, event: NoticeEvent): NoticeState {
  switch (event.type) {
    case "turnedOff":
      return { notice: null, turningOff: true };
    case "turnOffFailed":
      return { notice: "notificationRemoveFailed", turningOff: false };
    case "removed": {
      // "Delete all data" clears the data before the permission, so no data means that.
      const expected = state.turningOff || !event.dataExists;
      return { notice: expected ? null : "notificationRemoved", turningOff: false };
    }
    case "asked":
      return NO_NOTICE;
    case "answered":
      return { notice: event.granted ? null : "notificationDenied", turningOff: false };
    case "askFailed":
      return { notice: "notificationRequestFailed", turningOff: false };
    case "tested":
      return {
        ...state,
        notice: event.shown ? "notificationTestSent" : "notificationTestFailed",
      };
  }
}
