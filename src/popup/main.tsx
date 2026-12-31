import { t } from "../i18n.ts";
import { render } from "../ui/render.tsx";
import { Popup } from "./Popup.tsx";
import "../ui/ui.css";
import "./popup.css";

render(<Popup />, t("extensionName"));
