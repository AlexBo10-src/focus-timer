import { t } from "../i18n.ts";
import { useClickGuard } from "../ui/useClickGuard.ts";

// `view` changes when the buttons above change, which can move this one.
export function SettingsButton({ view }: { view: string }) {
  const guarded = useClickGuard(view);

  function onClick() {
    if (guarded) return;
    chrome.runtime
      .openOptionsPage()
      .catch((error: unknown) => console.error("Could not open the settings.", error));
  }

  return (
    <button type="button" className="link" aria-disabled={guarded} onClick={onClick}>
      {t("openSettings")}
    </button>
  );
}
