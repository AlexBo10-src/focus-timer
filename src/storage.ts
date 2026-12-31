// The only file that uses chrome.storage (SPEC 5.3), so encryption could be added here.
import { addMissingSettings } from "./core/settings.ts";
import type { StoredData } from "./core/types.ts";

// Everything is under one key, so a session and the timer state are always saved together.
const DATA_KEY = "data";

export async function loadData(): Promise<StoredData | undefined> {
  const items = await chrome.storage.local.get<{ [DATA_KEY]?: StoredData }>(DATA_KEY);
  const data = items[DATA_KEY];
  return data && addMissingSettings(data);
}

// Only the service worker may call saveData and clearData (SPEC 5.3).
export async function saveData(data: StoredData): Promise<void> {
  await chrome.storage.local.set({ [DATA_KEY]: data });
}

export async function clearData(): Promise<void> {
  await chrome.storage.local.clear();
}

// Returns a function that stops listening.
export function onDataChanged(listener: () => void): () => void {
  chrome.storage.local.onChanged.addListener(listener);
  return () => chrome.storage.local.onChanged.removeListener(listener);
}
