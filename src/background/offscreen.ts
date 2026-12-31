// A service worker cannot play audio, so a hidden page does it. The page plays the sound
// when it loads and closes itself. Nothing is sent to it, because a message would also
// reach the popup and the settings page.
export async function playSoundOffscreen(): Promise<void> {
  const open = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (open.length > 0) return; // Still playing. Chrome allows only one.
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Plays a short sound when a focus session or break ends.",
  });
}
