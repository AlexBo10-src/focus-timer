import { type RefObject, useRef } from "react";
import { hasConsent } from "../core/consent.ts";
import { cycleProgress } from "../core/cycleProgress.ts";
import { minutesFor } from "../core/timer.ts";
import type { StoredData, TimerState } from "../core/types.ts";
import { t } from "../i18n.ts";
import { Disclosure } from "../ui/Disclosure.tsx";
import { useRestoredFocus } from "../ui/useRestoredFocus.ts";
import { type Send, useStoredData } from "../ui/useStoredData.ts";
import { BreakView } from "./BreakView.tsx";
import { FocusView } from "./FocusView.tsx";
import { IdleView } from "./IdleView.tsx";
import { LongBreakIcon } from "./LongBreakIcon.tsx";
import { Progress } from "./Progress.tsx";
import { ReviewView } from "./ReviewView.tsx";
import { SettingsButton } from "./SettingsButton.tsx";
import { Summary } from "./Summary.tsx";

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
  const title = useRef<HTMLHeadingElement>(null);
  const data = snapshot?.data;
  const view = snapshot && (hasConsent(data) ? viewKey(data.timer) : "disclosure");
  useRestoredFocus(view, title);

  return (
    <main>
      <h1>{t("extensionName")}</h1>
      {__FAST_BUILD__ && <p className="fast-build">FAST TEST</p>}
      {snapshot && hasConsent(data) && (
        <Main data={data} now={snapshot.readAt} send={send} title={title} />
      )}
      {view === "disclosure" && <Disclosure send={send} title={title} />}
      {failed && <p role="alert">{t("errorNotSaved")}</p>}
    </main>
  );
}

interface MainProps {
  data: StoredData;
  now: number;
  send: Send;
  title: RefObject<HTMLHeadingElement | null>;
}

function Main({ data, now, send, title }: MainProps) {
  const progress = cycleProgress(data, now);
  const isLongBreak = progress.phase === "longBreak";
  const view = viewKey(data.timer);
  return (
    <>
      <section className={isLongBreak ? "timer long-break" : "timer"}>
        {isLongBreak && <LongBreakIcon />}
        {/* Outside the changing view, so screen readers announce each new phase. */}
        <div role="status">
          <h2 ref={title} tabIndex={-1} className="phase">
            {describeTimer(data.timer)}
          </h2>
          <Progress progress={progress} />
        </div>
        <CurrentView key={view} data={data} send={send} />
      </section>
      <Summary sessions={data.sessions} now={now} />
      <SettingsButton view={view} />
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
