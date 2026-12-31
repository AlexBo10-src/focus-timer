import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { hasNotifications, NOTIFICATIONS, showTest, turnOffNotifications } from "../notification.ts";
import { loadData } from "../storage.ts";
import { nextNotice, NO_NOTICE, type NoticeEvent } from "./notificationNotice.ts";

// The Chrome permission is the setting, so `on` always comes from Chrome.
export function useNotificationSetting() {
  const [on, setOn] = useState(false);
  const [{ notice }, dispatch] = useReducer(nextNotice, NO_NOTICE);
  const asking = useRef(false);
  const otherTabs = useRef<BroadcastChannel>(null);

  useEffect(() => {
    const update = () => void hasNotifications().then(setOn);
    const onAdded = () => {
      update();
      dispatch({ type: "answered", granted: true });
    };
    const onRemoved = () => {
      update();
      void loadData().then((data) => dispatch({ type: "removed", dataExists: Boolean(data) }));
    };
    const channel = new BroadcastChannel("notification-setting");
    channel.onmessage = ({ data }: MessageEvent<NoticeEvent>) => dispatch(data);
    otherTabs.current = channel;
    chrome.permissions.onAdded.addListener(onAdded);
    chrome.permissions.onRemoved.addListener(onRemoved);
    update();
    return () => {
      channel.close();
      chrome.permissions.onAdded.removeListener(onAdded);
      chrome.permissions.onRemoved.removeListener(onRemoved);
    };
  }, []);

  const turnOn = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    dispatch({ type: "asked" });
    try {
      // Chrome only accepts this directly from a click, so nothing may be awaited before.
      const granted = await chrome.permissions.request(NOTIFICATIONS);
      dispatch({ type: "answered", granted });
    } catch (error) {
      console.error("Could not request the permission.", error);
      dispatch({ type: "askFailed" });
    }
    asking.current = false;
  }, []);

  const turnOff = useCallback(async () => {
    const announce = (event: NoticeEvent) => {
      dispatch(event);
      otherTabs.current?.postMessage(event);
    };
    announce({ type: "turnedOff" });
    try {
      await turnOffNotifications();
    } catch (error) {
      console.error("Could not remove the permission.", error);
      announce({ type: "turnOffFailed" });
    }
  }, []);

  const test = useCallback(async () => {
    try {
      await showTest();
      dispatch({ type: "tested", shown: true });
    } catch (error) {
      console.error("Could not show the notification.", error);
      dispatch({ type: "tested", shown: false });
    }
  }, []);

  return { on, notice, turnOn, turnOff, test };
}
