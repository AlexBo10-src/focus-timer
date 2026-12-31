import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";

export function render(page: ReactNode, title: string): void {
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("The page has no #root element");
  }
  document.title = title;
  createRoot(root).render(<StrictMode>{page}</StrictMode>);
}
