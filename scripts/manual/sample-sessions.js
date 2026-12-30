/* global chrome, console */
// For manual tests only. Paste it into the console of the popup of the fast build (README).
// It replaces the saved sessions with samples at the 7-day and 90-day limits.
(async () => {
  if (!chrome.i18n.getMessage("extensionName").includes("FAST TEST")) {
    throw new Error("Stopped: this is not the fast build. Nothing was changed.");
  }
  const { data } = await chrome.storage.local.get("data");
  if (!data?.consent || data.timer.status !== "idle") {
    throw new Error("Stopped: agree to the notice and end the timer first. Nothing was changed.");
  }

  const MINUTE = 60_000;
  const now = Date.now();
  const limit = now - 90 * 24 * 60 * MINUTE;
  const daysAgo = (days, hour, minute) => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    return date.setHours(hour, minute, 0, 0);
  };
  const sample = (name, startedAt, outcome, kinds) => ({
    id: `sample: ${name}`,
    startedAt,
    endedAt: startedAt + 2 * MINUTE,
    plannedMinutes: 2,
    outcome,
    interruptions: kinds.map((kind) => ({ at: startedAt + MINUTE, kind })),
  });

  data.sessions = [
    sample("1 hour over 90 days", limit - 60 * MINUTE, "completed", []),
    sample("2 minutes under 90 days", limit + 2 * MINUTE, "completed", []),
    sample("7 days ago, 23:59", daysAgo(7, 23, 59), "completed", ["self"]),
    sample("6 days ago, 00:00", daysAgo(6, 0, 0), "abandoned", ["external", "external"]),
    sample("today, 00:00", daysAgo(0, 0, 0), "completed", ["self"]),
  ];
  await chrome.storage.local.set({ data });

  console.log(`5 samples saved. Expected in the popup:
                 Today   Last 7 days
Completed          1          1
Abandoned          0          1
Interruptions      1          3
  Me               1          1
  Someone else     0          2

Reopen the popup: 4 sessions stay, without "1 hour over 90 days".
Reopen it after 2 more minutes: 3 stay, without "2 minutes under 90 days".
To list them: (await chrome.storage.local.get()).data.sessions.map((s) => s.id)`);
})();
