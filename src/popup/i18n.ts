import type messages from "../../public/_locales/en/messages.json";

// Checking the key matters: Chrome returns an empty text for an unknown one.
export function t(key: keyof typeof messages, ...values: (string | number)[]): string {
  return chrome.i18n.getMessage(key, values.map(String));
}
