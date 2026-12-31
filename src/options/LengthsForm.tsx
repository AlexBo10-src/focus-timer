import { type FormEvent, useRef, useState } from "react";
import { isValidLength, LENGTH_LIMITS } from "../core/settings.ts";
import type { Lengths } from "../core/types.ts";
import { t } from "../i18n.ts";
import type { Send } from "../ui/useStoredData.ts";
import { parseLength } from "./parseLength.ts";

const FIELDS = [
  { key: "focusMinutes", label: "settingsFocus", range: "settingsMinutesRange" },
  { key: "shortBreakMinutes", label: "settingsShortBreak", range: "settingsMinutesRange" },
  { key: "longBreakMinutes", label: "settingsLongBreak", range: "settingsMinutesRange" },
  { key: "sessionsBeforeLongBreak", label: "settingsSessions", range: "settingsSessionsRange" },
] as const;

type Texts = Record<keyof Lengths, string>;

export function LengthsForm({ saved, send }: { saved: Lengths; send: Send }) {
  // Starts with the saved numbers and then keeps what the user types, so a change of the
  // timer in the background never replaces it.
  const [texts, setTexts] = useState<Texts>(() => ({
    focusMinutes: String(saved.focusMinutes),
    shortBreakMinutes: String(saved.shortBreakMinutes),
    longBreakMinutes: String(saved.longBreakMinutes),
    sessionsBeforeLongBreak: String(saved.sessionsBeforeLongBreak),
  }));
  const [showErrors, setShowErrors] = useState(false);
  const [done, setDone] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setDone(false);
    const lengths: Lengths = {
      focusMinutes: parseLength(texts.focusMinutes),
      shortBreakMinutes: parseLength(texts.shortBreakMinutes),
      longBreakMinutes: parseLength(texts.longBreakMinutes),
      sessionsBeforeLongBreak: parseLength(texts.sessionsBeforeLongBreak),
    };
    const wrong = FIELDS.find(({ key }) => !isValidLength(key, lengths[key]));
    setShowErrors(wrong !== undefined);
    if (wrong) {
      form.current?.querySelector<HTMLInputElement>(`#${wrong.key}`)?.focus();
      return;
    }
    setDone(await send({ type: "saveLengths", lengths }));
  }

  return (
    <form ref={form} noValidate onSubmit={(event) => void onSubmit(event)}>
      <h2>{t("settingsLengths")}</h2>
      {FIELDS.map(({ key, label, range }) => {
        const { min, max } = LENGTH_LIMITS[key];
        const wrong = showErrors && !isValidLength(key, parseLength(texts[key]));
        return (
          <div key={key} className="field">
            <label htmlFor={key}>{t(label)}</label>
            <input
              id={key}
              type="number"
              min={min}
              max={max}
              step={1}
              value={texts[key]}
              aria-invalid={wrong}
              aria-describedby={wrong ? `${key}-error` : `${key}-range`}
              onChange={(event) => {
                setTexts({ ...texts, [key]: event.target.value });
                setDone(false);
              }}
            />
            {wrong ? (
              <p id={`${key}-error`} className="error">
                {t("settingsError", min, max)}
              </p>
            ) : (
              <p id={`${key}-range`} className="help">
                {t(range, min, max)}
              </p>
            )}
          </div>
        );
      })}
      <button type="submit">{t("settingsSave")}</button>
      <p role="status">{done && t("settingsSaved")}</p>
    </form>
  );
}
