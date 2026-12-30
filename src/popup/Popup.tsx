import { hasConsent } from "../core/consent.ts";
import { cycleProgress } from "../core/cycleProgress.ts";
import { minutesFor } from "../core/timer.ts";
import type { StoredData, TimerState } from "../core/types.ts";
import { BreakView } from "./BreakView.tsx";
import { DeleteData } from "./DeleteData.tsx";
import { Disclosure } from "./Disclosure.tsx";
import { FocusView } from "./FocusView.tsx";
import { t } from "./i18n.ts";
import { IdleView } from "./IdleView.tsx";
import { LongBreakIcon } from "./LongBreakIcon.tsx";
import { Progress } from "./Progress.tsx";
import { ReviewView } from "./ReviewView.tsx";
import { Summary } from "./Summary.tsx";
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
  const { snapshot, failed, send } = useStoredData();
  return (
    <main>
      <h1>{t("extensionName")}</h1>
      {__FAST_BUILD__ && (
        <p className="fast-build">FAST TEST: 2 min focus, 1 min short break, 2 min long break</p>
      )}
      {snapshot &&
        (hasConsent(snapshot.data) ? (
          <Main data={snapshot.data} now={snapshot.readAt} send={send} />
        ) : (
          <Disclosure send={send} />
        ))}
      {failed && <p role="alert">{t("errorNotSaved")}</p>}
    </main>
  );
}

function Main({ data, now, send }: { data: StoredData; now: number; send: Send }) {
  const progress = cycleProgress(data, now);
  const isLongBreak = progress.phase === "longBreak";
  const view = viewKey(data.timer);
  return (
    <>
      <section className={isLongBreak ? "timer long-break" : "timer"}>
        {isLongBreak && <LongBreakIcon />}
        {/* Outside the changing view, so screen readers announce each new phase. */}
        <div role="status">
          <p className="phase">{describeTimer(data.timer)}</p>
          <Progress progress={progress} />
        </div>
        <CurrentView key={view} data={data} send={send} />
      </section>
      <Summary sessions={data.sessions} now={now} />
      <DeleteData view={view} send={send} />
    </>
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
        <BreakView phase={timer.phase} session={timer} send={send} />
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
