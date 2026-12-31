import { useState } from "react";
import { t } from "../i18n.ts";
import { playSound } from "../sound.ts";
import type { Send } from "../ui/useStoredData.ts";

export function SoundSetting({ on, send }: { on: boolean; send: Send }) {
  const [failed, setFailed] = useState(false);

  async function play() {
    setFailed(false);
    try {
      await playSound();
    } catch (error) {
      console.error("Could not play the sound.", error);
      setFailed(true);
    }
  }

  return (
    <section>
      <h2>{t("soundTitle")}</h2>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={on}
          onChange={(event) => void send({ type: "setSound", on: event.target.checked })}
        />
        {t("soundLabel")}
      </label>
      <button type="button" className="secondary" onClick={() => void play()}>
        {t("soundPlay")}
      </button>
      <p role="status">{failed && t("soundError")}</p>
    </section>
  );
}
