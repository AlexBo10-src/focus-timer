import { useEffect, useState } from "react";
import { formatCountdown } from "./formatCountdown.ts";
import type { Send } from "../ui/useStoredData.ts";

export function Countdown({ endsAt, send }: { endsAt: number; send: Send }) {
  const [now, setNow] = useState(() => Date.now());
  const ended = now >= endsAt;

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Ends the phase now instead of waiting for the alarm.
    if (ended) void send({ type: "sync" });
  }, [ended, send]);

  // role="timer" is not announced every second.
  return (
    <p className="countdown" role="timer">
      {formatCountdown(endsAt - now)}
    </p>
  );
}
