import { summarize, type Totals } from "../core/summary.ts";
import type { SessionRecord } from "../core/types.ts";
import { t } from "../i18n.ts";

export function Summary({ sessions, now }: { sessions: SessionRecord[]; now: number }) {
  const { today, lastSevenDays } = summarize(sessions, now);
  if (lastSevenDays.completed + lastSevenDays.abandoned === 0) {
    return <p className="summary-empty">{t("summaryEmpty")}</p>;
  }

  const row = (label: string, key: keyof Totals, detail = false) => (
    <tr className={detail ? "detail" : undefined}>
      <th scope="row">{label}</th>
      <td>{today[key]}</td>
      <td>{lastSevenDays[key]}</td>
    </tr>
  );
  return (
    <table>
      <caption>{t("summaryTitle")}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">{t("summaryToday")}</th>
          <th scope="col">{t("summaryLastSevenDays")}</th>
        </tr>
      </thead>
      <tbody>
        {row(t("summaryCompleted"), "completed")}
        {row(t("summaryAbandoned"), "abandoned")}
        {row(t("summaryInterruptions"), "interruptions")}
        {row(t("interruptionSelf"), "self", true)}
        {row(t("interruptionExternal"), "external", true)}
      </tbody>
    </table>
  );
}
