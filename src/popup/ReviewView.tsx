import type { ActivePhase } from "../core/types.ts";
import { ActionButton } from "./ActionButton.tsx";
import { t } from "./i18n.ts";
import { useClickGuard } from "./useClickGuard.ts";
import type { Send } from "./useStoredData.ts";

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export function ReviewView({ session, send }: { session: ActivePhase; send: Send }) {
  const guarded = useClickGuard();
  const { sessionId, endsAt } = session;
  return (
    <>
      <p>{t("reviewExplanation", dateFormat.format(endsAt))}</p>
      <div className="actions">
        <ActionButton
          label={t("reviewYes")}
          command={{ type: "answerReview", sessionId, counts: true }}
          send={send}
          disabled={guarded}
        />
        <ActionButton
          label={t("reviewNo")}
          command={{ type: "answerReview", sessionId, counts: false }}
          send={send}
          disabled={guarded}
          secondary
        />
      </div>
    </>
  );
}
