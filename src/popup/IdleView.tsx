import type { RunningPhase } from "../core/types.ts";
import { ActionButton } from "../ui/ActionButton.tsx";
import { t } from "../i18n.ts";
import { useClickGuard } from "../ui/useClickGuard.ts";
import type { Send } from "../ui/useStoredData.ts";

const START_LABELS = {
  focus: "startFocus",
  shortBreak: "startShortBreak",
  longBreak: "startLongBreak",
} as const;

export function IdleView({ next, minutes, send }: { next: RunningPhase; minutes: number; send: Send }) {
  const guarded = useClickGuard();
  return (
    <>
      {next === "focus" && <p>{t("plannedMinutes", minutes)}</p>}
      {next === "longBreak" && <p>{t("longBreakEarned", minutes)}</p>}
      <div className={next === "focus" ? "actions" : "actions stacked"}>
        <ActionButton
          label={t(START_LABELS[next], minutes)}
          command={{ type: "start", phase: next }}
          send={send}
          inactive={guarded}
        />
        {next !== "focus" && (
          <ActionButton
            label={t(next === "longBreak" ? "skipLongBreak" : "skipShortBreak")}
            command={{ type: "skipSuggestedBreak", phase: next }}
            send={send}
            inactive={guarded}
            secondary
          />
        )}
      </div>
    </>
  );
}
