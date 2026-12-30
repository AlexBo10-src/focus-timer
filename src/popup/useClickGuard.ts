import { useEffect, useState } from "react";

const GUARD_MS = 500;

// Keeps buttons inactive for a moment after the view changes, so the second click of a
// double-click does not press the button that replaced the first one.
// It starts again when the component appears and whenever `view` changes.
export function useClickGuard(view = ""): boolean {
  const [readyView, setReadyView] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setReadyView(view), GUARD_MS);
    return () => clearTimeout(timeout);
  }, [view]);

  return readyView !== view;
}
