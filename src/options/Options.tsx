import { useRef } from "react";
import { hasConsent } from "../core/consent.ts";
import type { Settings } from "../core/types.ts";
import { t } from "../i18n.ts";
import { DeleteData } from "../ui/DeleteData.tsx";
import { Disclosure } from "../ui/Disclosure.tsx";
import { useRestoredFocus } from "../ui/useRestoredFocus.ts";
import { type Send, useStoredData } from "../ui/useStoredData.ts";
import { LengthsForm } from "./LengthsForm.tsx";
import { NotificationSetting } from "./NotificationSetting.tsx";
import { SoundSetting } from "./SoundSetting.tsx";

export function Options() {
  const { snapshot, failed, send } = useStoredData();
  const title = useRef<HTMLHeadingElement>(null);
  const data = snapshot?.data;
  const view = snapshot && (hasConsent(data) ? "settings" : "disclosure");
  useRestoredFocus(view, title);

  return (
    <main>
      <h1 ref={title} tabIndex={-1}>
        {t("settingsTitle")}
      </h1>
      {__FAST_BUILD__ && <p className="fast-build">FAST TEST</p>}
      {failed && <p role="alert">{t("errorNotSaved")}</p>}
      {view === "disclosure" && <Disclosure send={send} />}
      {hasConsent(data) && <AllSettings settings={data.settings} send={send} />}
      {/* Also offered while data with an older consent waits for a new answer. */}
      {data && view && <DeleteData view={view} send={send} />}
    </main>
  );
}

function AllSettings({ settings, send }: { settings: Settings; send: Send }) {
  return (
    <>
      <LengthsForm saved={settings} send={send} />
      <SoundSetting on={settings.sound} send={send} />
      <NotificationSetting />
    </>
  );
}
