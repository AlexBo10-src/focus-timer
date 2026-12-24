import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Popup } from "./Popup.tsx";
import "./popup.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("popup.html has no #root element");
}

document.title = chrome.i18n.getMessage("extensionName");

createRoot(root).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
