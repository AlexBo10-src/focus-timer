import type { Message } from "../messages.ts";
import { closeOnClick } from "../notification.ts";
import { handleMessage, reconcileNow } from "./controller.ts";

// Chrome only wakes the service worker for listeners registered here, at the top level.
chrome.alarms.onAlarm.addListener((alarm) => {
  // An alarm can fire slightly early. Its scheduled time counts as reached.
  void reconcileNow(Math.max(Date.now(), alarm.scheduledTime));
});

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  void handleMessage(message).then(sendResponse);
  return true; // Keeps the channel open for the asynchronous reply.
});

// Chrome can drop alarms when it restarts, so these events must also wake the service worker.
chrome.runtime.onStartup.addListener(() => void reconcileNow());
chrome.runtime.onInstalled.addListener(() => void reconcileNow());

// Chrome offers the notifications API only with the permission, which can arrive later.
closeOnClick();
chrome.permissions.onAdded.addListener(closeOnClick);

void reconcileNow();
