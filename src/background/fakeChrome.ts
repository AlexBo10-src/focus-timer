// Test only. Replaces the few Chrome APIs that the service worker uses.
import { vi } from "vitest";
import messages from "../../public/_locales/en/messages.json" with { type: "json" };
import type { StoredData } from "../core/types.ts";

type Listener = (...args: never[]) => unknown;

export function installFakeChrome() {
  let items: { data?: StoredData } = {};
  const alarms = new Map<string, chrome.alarms.AlarmCreateInfo>();
  const badge = { text: "" };
  const listeners: Record<string, Listener> = {};
  const event = (name: string) => ({
    addListener: (listener: Listener) => {
      listeners[name] = listener;
    },
  });

  // Copies the data, as Chrome does, and waits, so tasks out of order would lose changes.
  const get = vi.fn(async () => {
    await Promise.resolve();
    return structuredClone(items);
  });
  const set = vi.fn(async (next: { data: StoredData }) => {
    const copy = structuredClone(next);
    await Promise.resolve();
    items = copy;
  });
  const clear = vi.fn(async () => {
    await Promise.resolve();
    items = {};
  });
  const create = vi.fn(async (name: string, info: chrome.alarms.AlarmCreateInfo) => {
    alarms.set(name, info);
  });

  const clearAlarm = vi.fn(async (name: string) => alarms.delete(name));

  // Notifications by ID. Like Chrome, the API works only with the permission.
  const notifications = new Map<string, { title: string; message: string }>();
  const permission = { granted: false };
  const requirePermission = () => {
    if (!permission.granted) throw new Error("notifications is not available");
  };
  const notify = vi.fn(async (id: string, { title, message }: chrome.notifications.NotificationCreateOptions) => {
    requirePermission();
    notifications.set(id, { title, message });
    return id;
  });
  const removePermission = vi.fn(async () => {
    permission.granted = false;
    return true;
  });
  const offscreen = { open: false };
  const playSound = vi.fn(async () => {
    offscreen.open = true;
  });

  // Replaces what is stored, as if another version had saved it.
  const reset = (data?: StoredData) => {
    items = data ? { data } : {};
    set.mockClear();
  };

  vi.stubGlobal("chrome", {
    storage: { local: { get, set, clear } },
    alarms: {
      create,
      clear: clearAlarm,
      getAll: async () => [...alarms.keys()].map((name) => ({ name })),
      onAlarm: event("alarm"),
    },
    action: {
      setBadgeText: async ({ text }: { text: string }) => {
        badge.text = text;
      },
      setBadgeBackgroundColor: async () => undefined,
      setBadgeTextColor: async () => undefined,
    },
    runtime: {
      onMessage: event("message"),
      onStartup: event("startup"),
      onInstalled: event("installed"),
      getURL: (path: string) => path,
      getContexts: async () => (offscreen.open ? [{}] : []),
    },
    i18n: { getMessage: (key: keyof typeof messages) => messages[key].message },
    offscreen: { createDocument: playSound },
    permissions: {
      contains: async () => permission.granted,
      remove: removePermission,
      onAdded: event("permissionAdded"),
    },
    notifications: {
      create: notify,
      clear: async (id: string) => {
        requirePermission();
        return notifications.delete(id);
      },
      onClicked: event("notificationClicked"),
    },
  });

  return {
    alarms,
    badge,
    listeners,
    create,
    set,
    clear,
    clearAlarm,
    reset,
    notifications,
    permission,
    notify,
    removePermission,
    offscreen,
    playSound,
    stored: () => items.data,
  };
}
