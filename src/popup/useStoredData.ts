import { useCallback, useEffect, useState } from "react";
import { createInitialData } from "../core/timer.ts";
import type { StoredData } from "../core/types.ts";
import type { Message, Reply } from "../messages.ts";
import { loadData } from "../storage.ts";

export type Send = (message: Message) => Promise<void>;

interface PopupState {
  data: StoredData | null;
  failed: boolean;
}

// Shows what is in storage, never what a click is expected to do.
export function useStoredData() {
  const [state, setState] = useState<PopupState>({ data: null, failed: false });

  const send = useCallback<Send>(async (message) => {
    const result = await sendAndRead(message);
    setState((previous) => ({ ...previous, ...result }));
  }, []);

  useEffect(() => {
    const onChanged = () => {
      void readData().then((data) => setState((previous) => ({ ...previous, data })));
    };
    chrome.storage.local.onChanged.addListener(onChanged);
    void sendAndRead({ type: "sync" }).then((result) =>
      setState((previous) => ({ ...previous, ...result })),
    );
    return () => chrome.storage.local.onChanged.removeListener(onChanged);
  }, []);

  return { ...state, send };
}

async function sendAndRead(message: Message): Promise<Partial<PopupState>> {
  try {
    const reply = await chrome.runtime.sendMessage<Message, Reply>(message);
    return { data: await readData(), failed: !reply.ok && reply.reason === "failed" };
  } catch (error) {
    console.error("Could not reach the service worker or storage.", error);
    return { failed: true };
  }
}

async function readData(): Promise<StoredData> {
  return (await loadData()) ?? createInitialData(Date.now());
}
