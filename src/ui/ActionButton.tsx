import { useState } from "react";
import type { Message } from "../messages.ts";
import type { Send } from "./useStoredData.ts";

interface Props {
  label: string;
  command: Message;
  send: Send;
  inactive: boolean;
  // Interruption buttons stay active while saving, so every rapid click counts.
  repeatable?: boolean;
  secondary?: boolean;
  danger?: boolean;
}

export function ActionButton({ label, command, send, inactive, repeatable, secondary, danger }: Props) {
  const [sending, setSending] = useState(false);
  const ignoresClicks = inactive || (sending && !repeatable);

  async function onClick() {
    if (ignoresClicks) return;
    setSending(true);
    await send(command);
    setSending(false);
  }

  return (
    <button
      type="button"
      className={danger ? "danger" : secondary ? "secondary" : undefined}
      // Not `disabled`, because a disabled button loses the keyboard focus.
      aria-disabled={ignoresClicks}
      onClick={() => void onClick()}
    >
      {label}
    </button>
  );
}
