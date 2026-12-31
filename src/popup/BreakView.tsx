import type { ActivePhase, BreakPhase } from "../core/types.ts";
import { ActionButton } from "../ui/ActionButton.tsx";
import { Countdown } from "./Countdown.tsx";
import { t } from "../i18n.ts";
import { useClickGuard } from "../ui/useClickGuard.ts";
import type { Send } from "../ui/useStoredData.ts";

interface Props {
  phase: BreakPhase;
  session: ActivePhase;
  send: Send;
}

export function BreakView({ phase, session, send }: Props) {
  const guarded = useClickGuard();
  return (
    <>
      <Countdown endsAt={session.endsAt} send={send} />
      <div className="actions">
        <ActionButton
          label={t(phase === "longBreak" ? "skipLongBreak" : "skipShortBreak")}
          command={{ type: "skipRunningBreak", sessionId: session.sessionId }}
          send={send}
          inactive={guarded}
          secondary
        />
      </div>
    </>
  );
}
