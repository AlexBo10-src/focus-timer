// The optional notification (SPEC 4.5). The Chrome permission is the setting.
import type { RunningPhase } from "./core/types.ts";
import { t } from "./i18n.ts";

export const NOTIFICATIONS = { permissions: ["notifications" as const] };

// Always the same ID, so a new notification replaces the old one.
const NOTIFICATION_ID = "phase-end";

const NEXT_MESSAGES = {
  focus: "notificationNextFocus",
  shortBreak: "notificationNextShortBreak",
  longBreak: "notificationNextLongBreak",
} as const;

export function hasNotifications(): Promise<boolean> {
  return chrome.permissions.contains(NOTIFICATIONS);
}

export async function showPhaseEnd(ended: RunningPhase, next: RunningPhase): Promise<void> {
  await show(
    t(ended === "focus" ? "notificationFocusEnded" : "notificationBreakEnded"),
    t(NEXT_MESSAGES[next]),
  );
}

export async function showTest(): Promise<void> {
  await show(t("notificationTestTitle"), t("notificationTestMessage"));
}

// Without the permission, chrome.notifications may not exist, so check that first.
async function show(title: string, message: string): Promise<void> {
  if (!(await hasNotifications())) return;
  await chrome.notifications.create(NOTIFICATION_ID, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message,
    silent: true, // The sound setting controls all sound.
  });
}

export async function clearNotification(): Promise<void> {
  if (await hasNotifications()) await chrome.notifications.clear(NOTIFICATION_ID);
}

export async function turnOffNotifications(): Promise<void> {
  if (!(await hasNotifications())) return;
  // Without the permission the notification could not be cleared, so clear it first.
  await chrome.notifications.clear(NOTIFICATION_ID);
  if (!(await chrome.permissions.remove(NOTIFICATIONS))) {
    throw new Error("Chrome kept the notifications permission");
  }
}

// Chrome ignores a listener that is already registered, so this can be called again.
export function closeOnClick(): void {
  chrome.notifications?.onClicked?.addListener(onClicked);
}

function onClicked(id: string): void {
  void chrome.notifications.clear(id);
}
