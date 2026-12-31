import { t } from "../i18n.ts";
import { render } from "../ui/render.tsx";
import { Options } from "./Options.tsx";
import "../ui/ui.css";
import "./options.css";

render(<Options />, t("settingsTitle"));
