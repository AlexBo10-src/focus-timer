import type { RunningPhase } from "../core/types.ts";
import { ActionButton } from "./ActionButton.tsx";
import { t } from "./i18n.ts";
import { useClickGuard } from "./useClickGuard.ts";
import type { Send } from "./useStoredData.ts";

export function IdleView({ next, minutes, send }: { next: RunningPhase; minutes: number; send: Send }) {
  const guarded = useClickGuard();
  return (
    <>
      <p>{t("plannedMinutes", minutes)}</p>
      <div className="actions">
        <ActionButton
          label={t(next === "focus" ? "startFocus" : "startBreak")}
          command={{ type: "start", phase: next }}
          send={send}
          disabled={guarded}
        />
        {next !== "focus" && (
          <ActionButton
            label={t("skipBreak")}
            command={{ type: "skipSuggestedBreak", phase: next }}
            send={send}
            disabled={guarded}
            secondary
          />
        )}
      </div>
    </>
  );
}
