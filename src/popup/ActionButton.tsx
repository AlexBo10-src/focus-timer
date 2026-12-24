import { useState } from "react";
import type { Command } from "../messages.ts";
import type { Send } from "./useStoredData.ts";

interface Props {
  label: string;
  command: Command;
  send: Send;
  disabled: boolean;
  // Interruption buttons stay enabled while saving, so every rapid click counts.
  repeatable?: boolean;
  secondary?: boolean;
}

export function ActionButton({ label, command, send, disabled, repeatable, secondary }: Props) {
  const [sending, setSending] = useState(false);

  async function onClick() {
    setSending(true);
    await send(command);
    setSending(false);
  }

  return (
    <button
      type="button"
      className={secondary ? "secondary" : undefined}
      disabled={disabled || (sending && !repeatable)}
      onClick={() => void onClick()}
    >
      {label}
    </button>
  );
}
