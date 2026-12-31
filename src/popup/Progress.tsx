import type { CycleProgress } from "../core/cycleProgress.ts";
import { t } from "../i18n.ts";

export function Progress({ progress }: { progress: CycleProgress }) {
  const { done, total } = progress;
  return (
    <p className="progress">
      <span className="dots" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={index < done ? "dot done" : "dot"} />
        ))}
      </span>
      {describeProgress(progress)}
    </p>
  );
}

function describeProgress({ phase, done, total }: CycleProgress): string {
  switch (phase) {
    case "focus":
      return t("progressFocus", done + 1, total);
    case "shortBreak":
      return t("progressShortBreak", done, total);
    case "longBreak":
      return t("progressLongBreak", total);
  }
}
