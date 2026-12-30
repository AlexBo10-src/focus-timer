import { useState } from "react";
import type { Message } from "../messages.ts";
import type { Send } from "./useStoredData.ts";

interface Props {
  label: string;
  command: Message;
  send: Send;
  disabled: boolean;
  // Interruption buttons stay enabled while saving, so every rapid click counts.
  repeatable?: boolean;
  secondary?: boolean;
  danger?: boolean;
}

export function ActionButton({ label, command, send, disabled, repeatable, secondary, danger }: Props) {
  const [sending, setSending] = useState(false);

  async function onClick() {
    setSending(true);
    await send(command);
    setSending(false);
  }

  return (
    <button
      type="button"
      className={danger ? "danger" : secondary ? "secondary" : undefined}
      disabled={disabled || (sending && !repeatable)}
      onClick={() => void onClick()}
    >
      {label}
    </button>
  );
}
