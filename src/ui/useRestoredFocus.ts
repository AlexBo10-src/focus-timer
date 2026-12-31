import { type RefObject, useEffect, useRef } from "react";

// When a view change removes the button that had the focus, moves the focus to the new
// title. Does nothing the first time, or if the focus is somewhere else on the page.
export function useRestoredFocus(view: string | null, title: RefObject<HTMLElement | null>) {
  const previousView = useRef<string | null>(null);

  useEffect(() => {
    const changed = previousView.current !== null && previousView.current !== view;
    previousView.current = view;
    if (changed && document.activeElement === document.body) title.current?.focus();
  }, [view, title]);
}
