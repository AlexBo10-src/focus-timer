// Test only. Replaces the few Chrome APIs that the service worker uses.
import { vi } from "vitest";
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
    },
  });

  return { alarms, badge, listeners, create, set, clear, clearAlarm, reset, stored: () => items.data };
}
