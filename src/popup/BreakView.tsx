import type { ActivePhase } from "../core/types.ts";
import { ActionButton } from "./ActionButton.tsx";
import { Countdown } from "./Countdown.tsx";
import { t } from "./i18n.ts";
import { useClickGuard } from "./useClickGuard.ts";
import type { Send } from "./useStoredData.ts";

export function BreakView({ session, send }: { session: ActivePhase; send: Send }) {
  const guarded = useClickGuard();
  return (
    <>
      <Countdown endsAt={session.endsAt} send={send} />
      <div className="actions">
        <ActionButton
          label={t("skipBreak")}
          command={{ type: "skipRunningBreak", sessionId: session.sessionId }}
          send={send}
          disabled={guarded}
          secondary
        />
      </div>
    </>
  );
}
