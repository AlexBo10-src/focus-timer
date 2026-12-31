import { playSound } from "../sound.ts";

// Opened by the service worker only to play the sound once.
playSound()
  .catch((error: unknown) => console.error("Could not play the sound.", error))
  .finally(() => window.close());
