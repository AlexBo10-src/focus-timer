import type { ActivePhase } from "../core/types.ts";
import { ActionButton } from "../ui/ActionButton.tsx";
import { Countdown } from "./Countdown.tsx";
import { t } from "../i18n.ts";
import { useClickGuard } from "../ui/useClickGuard.ts";
import type { Send } from "../ui/useStoredData.ts";

export function FocusView({ session, send }: { session: ActivePhase; send: Send }) {
  const guarded = useClickGuard();
  const { sessionId, interruptions } = session;
  const self = interruptions.filter(({ kind }) => kind === "self").length;

  return (
    <>
      <Countdown endsAt={session.endsAt} send={send} />
      <p id="interrupted-by">{t("interruptedBy")}</p>
      <div className="actions" role="group" aria-labelledby="interrupted-by">
        <ActionButton
          label={t("interruptionSelf")}
          command={{ type: "logInterruption", sessionId, kind: "self" }}
          send={send}
          inactive={guarded}
          repeatable
        />
        <ActionButton
          label={t("interruptionExternal")}
          command={{ type: "logInterruption", sessionId, kind: "external" }}
          send={send}
          inactive={guarded}
          repeatable
        />
      </div>
      <p role="status">
        {t("interruptionCount", interruptions.length, self, interruptions.length - self)}
      </p>
      <div className="actions">
        <ActionButton
          label={t("abandonFocus")}
          command={{ type: "abandon", sessionId }}
          send={send}
          inactive={guarded}
          secondary
        />
      </div>
    </>
  );
}
