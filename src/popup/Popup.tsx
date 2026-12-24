import { minutesFor } from "../core/timer.ts";
import type { StoredData, TimerState } from "../core/types.ts";
import { BreakView } from "./BreakView.tsx";
import { FocusView } from "./FocusView.tsx";
import { t } from "./i18n.ts";
import { IdleView } from "./IdleView.tsx";
import { ReviewView } from "./ReviewView.tsx";
import { type Send, useStoredData } from "./useStoredData.ts";

const SUGGESTED_TITLES = {
  focus: "suggestFocus",
  shortBreak: "suggestShortBreak",
  longBreak: "suggestLongBreak",
} as const;

const RUNNING_TITLES = {
  focus: "runningFocus",
  shortBreak: "runningShortBreak",
  longBreak: "runningLongBreak",
} as const;

export function Popup() {
  const { data, failed, send } = useStoredData();
  return (
    <main>
      <h1>{t("extensionName")}</h1>
      {__FAST_BUILD__ && <p className="fast-build">FAST TEST: 2 min focus, 1 min breaks</p>}
      {/* Outside the changing view, so screen readers announce each new phase. */}
      <p className="phase" role="status">
        {data && describeTimer(data.timer)}
      </p>
      {data && <CurrentView key={viewKey(data.timer)} data={data} send={send} />}
      {failed && <p role="alert">{t("errorNotSaved")}</p>}
    </main>
  );
}

function CurrentView({ data, send }: { data: StoredData; send: Send }) {
  const { timer, settings } = data;
  switch (timer.status) {
    case "idle":
      return <IdleView next={timer.next} minutes={minutesFor(timer.next, settings)} send={send} />;
    case "needsReview":
      return <ReviewView session={timer} send={send} />;
    case "running":
      return timer.phase === "focus" ? (
        <FocusView session={timer} send={send} />
      ) : (
        <BreakView session={timer} send={send} />
      );
  }
}

// Changes when the buttons change, but not when an interruption is added.
function viewKey(timer: TimerState): string {
  return timer.status === "idle"
    ? `idle:${timer.next}:${timer.since}`
    : `${timer.status}:${timer.sessionId}`;
}

function describeTimer(timer: TimerState): string {
  switch (timer.status) {
    case "idle":
      return t(SUGGESTED_TITLES[timer.next]);
    case "running":
      return t(RUNNING_TITLES[timer.phase]);
    case "needsReview":
      return t("reviewTitle");
  }
}
