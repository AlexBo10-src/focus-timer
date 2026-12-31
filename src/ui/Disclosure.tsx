import type { RefObject } from "react";
import { DISCLOSURE_VERSION } from "../core/consent.ts";
import { PRIVACY_POLICY_URL } from "../links.ts";
import { ActionButton } from "./ActionButton.tsx";
import { t } from "../i18n.ts";
import { useClickGuard } from "./useClickGuard.ts";
import type { Send } from "./useStoredData.ts";

interface Props {
  send: Send;
  title?: RefObject<HTMLHeadingElement | null>;
}

export function Disclosure({ send, title }: Props) {
  const guarded = useClickGuard();
  return (
    <section className="disclosure">
      <h2 ref={title} tabIndex={-1}>
        {t("disclosureTitle")}
      </h2>
      <p>{t("disclosureIntro")}</p>
      <h3>{t("disclosureWhatTitle")}</h3>
      <ul>
        <li>{t("disclosureWhatSettings")}</li>
        <li>{t("disclosureWhatTimer")}</li>
        <li>{t("disclosureWhatSessions")}</li>
        <li>{t("disclosureWhatInterruptions")}</li>
        <li>{t("disclosureWhatConsent")}</li>
      </ul>
      <h3>{t("disclosureWhereTitle")}</h3>
      <p>{t("disclosureWhere")}</p>
      <h3>{t("disclosureWhenTitle")}</h3>
      <p>{t("disclosureWhen")}</p>
      <p>
        <a href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">
          {t("disclosurePolicy")}
        </a>
      </p>
      <p>{t("disclosureChoice")}</p>
      <div className="actions">
        <ActionButton
          label={t("disclosureAccept")}
          command={{ type: "acceptDisclosure", version: DISCLOSURE_VERSION }}
          send={send}
          inactive={guarded}
        />
      </div>
    </section>
  );
}
