export function Popup() {
  return (
    <main>
      <h1>{chrome.i18n.getMessage("extensionName")}</h1>
      <p>{chrome.i18n.getMessage("extensionDescription")}</p>
      <p>{chrome.i18n.getMessage("popupNotReady")}</p>
    </main>
  );
}
