import { useCallback, useEffect, useState } from "react";
import type { StoredData } from "../core/types.ts";
import type { Message, Reply } from "../messages.ts";
import { loadData, onDataChanged } from "../storage.ts";

export type Send = (message: Message) => Promise<void>;

interface Snapshot {
  data: StoredData | undefined; // undefined: nothing is stored
  readAt: number;
}

interface PopupState {
  snapshot: Snapshot | null; // null: not read yet
  failed: boolean;
}

// Shows what is in storage, never what a click is expected to do.
export function useStoredData() {
  const [state, setState] = useState<PopupState>({ snapshot: null, failed: false });

  const send = useCallback<Send>(async (message) => {
    const result = await sendAndRead(message);
    setState((previous) => ({ ...previous, ...result }));
  }, []);

  useEffect(() => {
    const stopListening = onDataChanged(() => {
      void readSnapshot().then((snapshot) => setState((previous) => ({ ...previous, snapshot })));
    });
    void sendAndRead({ type: "sync" }).then((result) =>
      setState((previous) => ({ ...previous, ...result })),
    );
    return stopListening;
  }, []);

  return { ...state, send };
}

async function sendAndRead(message: Message): Promise<Partial<PopupState>> {
  try {
    const reply = await chrome.runtime.sendMessage<Message, Reply>(message);
    return { snapshot: await readSnapshot(), failed: !reply.ok && reply.reason === "failed" };
  } catch (error) {
    console.error("Could not reach the service worker or storage.", error);
    return { failed: true };
  }
}

async function readSnapshot(): Promise<Snapshot> {
  return { data: await loadData(), readAt: Date.now() };
}
