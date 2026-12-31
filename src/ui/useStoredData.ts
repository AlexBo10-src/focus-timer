import { useCallback, useEffect, useState } from "react";
import type { StoredData } from "../core/types.ts";
import type { Message, Reply } from "../messages.ts";
import { loadData, onDataChanged } from "../storage.ts";

// Resolves to true if the message was accepted and saved.
export type Send = (message: Message) => Promise<boolean>;

interface Snapshot {
  data: StoredData | undefined; // undefined: nothing is stored
  readAt: number;
}

interface PageState {
  snapshot: Snapshot | null; // null: not read yet
  failed: boolean;
}

// Shows what is in storage, never what a click is expected to do.
export function useStoredData() {
  const [state, setState] = useState<PageState>({ snapshot: null, failed: false });

  const send = useCallback<Send>(async (message) => {
    const { accepted, change } = await sendAndRead(message);
    setState((previous) => ({ ...previous, ...change }));
    return accepted;
  }, []);

  useEffect(() => {
    const stopListening = onDataChanged(() => {
      void readSnapshot().then((snapshot) => setState((previous) => ({ ...previous, snapshot })));
    });
    void sendAndRead({ type: "sync" }).then(({ change }) =>
      setState((previous) => ({ ...previous, ...change })),
    );
    return stopListening;
  }, []);

  return { ...state, send };
}

async function sendAndRead(message: Message): Promise<{ accepted: boolean; change: Partial<PageState> }> {
  try {
    const reply = await chrome.runtime.sendMessage<Message, Reply>(message);
    const failed = !reply.ok && reply.reason === "failed";
    return { accepted: reply.ok, change: { snapshot: await readSnapshot(), failed } };
  } catch (error) {
    console.error("Could not reach the service worker or storage.", error);
    return { accepted: false, change: { failed: true } };
  }
}

async function readSnapshot(): Promise<Snapshot> {
  return { data: await loadData(), readAt: Date.now() };
}
