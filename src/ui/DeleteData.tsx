import { type RefObject, useEffect, useRef, useState } from "react";
import { ActionButton } from "./ActionButton.tsx";
import { t } from "../i18n.ts";
import { useClickGuard } from "./useClickGuard.ts";
import type { Send } from "./useStoredData.ts";

interface Props {
  view: string; // changes when the buttons above change, which can move these ones
  send: Send;
}

// The confirmation opens below the button, which stays in place, so a second click lands
// on the same button. If the page scrolls, "Delete everything" is still never under the
// pointer: it is in the right half, and this button is in the left half (ui.css).
export function DeleteData({ view, send }: Props) {
  const [confirming, setConfirming] = useState(false);
  const guarded = useClickGuard(view);
  const openButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  function open() {
    if (guarded && !confirming) return;
    setConfirming(true);
    // A second click moves the focus here. Send it back to Cancel.
    cancelButton.current?.focus();
  }

  function cancel() {
    setConfirming(false);
    openButton.current?.focus();
  }

  return (
    <section className="delete-data">
      <button
        ref={openButton}
        type="button"
        className="link"
        aria-expanded={confirming}
        aria-disabled={guarded && !confirming}
        onClick={open}
      >
        {t("deleteAll")}
      </button>
      {confirming && (
        <Confirmation view={view} send={send} onCancel={cancel} cancelButton={cancelButton} />
      )}
    </section>
  );
}

interface ConfirmationProps extends Props {
  onCancel: () => void;
  cancelButton: RefObject<HTMLButtonElement | null>;
}

function Confirmation({ view, send, onCancel, cancelButton }: ConfirmationProps) {
  const guarded = useClickGuard(view);

  useEffect(() => cancelButton.current?.focus(), [cancelButton]);

  return (
    <div
      className="confirmation"
      role="alertdialog"
      aria-labelledby="delete-question"
      aria-describedby="delete-explanation"
      // Clicking the text would take the focus away from Cancel. Buttons still work.
      onMouseDown={(event) => event.preventDefault()}
    >
      <p id="delete-question" className="phase">
        {t("deleteQuestion")}
      </p>
      <p id="delete-explanation">{t("deleteExplanation")}</p>
      <div className="actions">
        {/* Always active, because it receives the focus. */}
        <button ref={cancelButton} type="button" className="secondary" onClick={onCancel}>
          {t("deleteCancel")}
        </button>
        <ActionButton
          label={t("deleteConfirm")}
          command={{ type: "deleteAll" }}
          send={send}
          inactive={guarded}
          danger
        />
      </div>
    </div>
  );
}
