import { t } from "../i18n.ts";
import { useNotificationSetting } from "./useNotificationSetting.ts";

export function NotificationSetting() {
  const { on, notice, turnOn, turnOff, test } = useNotificationSetting();
  return (
    <section>
      <h2>{t("notificationTitle")}</h2>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={on}
          aria-describedby="notification-help"
          onChange={(event) => void (event.target.checked ? turnOn() : turnOff())}
        />
        {t("notificationLabel")}
      </label>
      <p id="notification-help" className="help">
        {t("notificationHelp")}
      </p>
      {on && (
        <>
          <button type="button" className="secondary" onClick={() => void test()}>
            {t("notificationTest")}
          </button>
          <p className="help">{t("notificationMacHelp")}</p>
        </>
      )}
      <p role="status">{notice && t(notice)}</p>
    </section>
  );
}
