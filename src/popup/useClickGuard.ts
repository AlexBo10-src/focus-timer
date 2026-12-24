import { useEffect, useState } from "react";

const GUARD_MS = 500;

// Keeps a new view's buttons disabled for a moment, so the second click of a
// double-click does not press the button that replaced the first one.
// Popup gives each view a key, so this starts again whenever the view changes.
export function useClickGuard(): boolean {
  const [guarded, setGuarded] = useState(true);

  useEffect(() => {
    const timeout = setTimeout(() => setGuarded(false), GUARD_MS);
    return () => clearTimeout(timeout);
  }, []);

  return guarded;
}
