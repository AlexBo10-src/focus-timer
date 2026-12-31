# SPEC: Focus timer with interruption log (Chrome extension)

- **Status:** Approved for planning
- **Version:** 0.6 (2026-12-30)
- **Name:** Focus Culprit (final; section 7.4)

## 1. Purpose

**Single purpose:** A focus timer that helps you see what interrupts your focus.

The user runs timed focus sessions and breaks. During a focus session, one click records an interruption as "Me" or "Someone else", and the timer keeps running. A summary shows today and the last 7 days.

**Project goal:** learn the full path from an empty repository to a public Chrome Web Store listing, including review and updates. When scope and learning the release process conflict, cut scope.

## 2. Principles

1. **No install warnings.** Required permissions must not trigger any.
2. **Local only.** No backend, accounts, analytics, or network requests.
3. **Honest data.** If the extension cannot know whether a session happened, it asks.
4. **Small scope.** Anything not listed under MVP is out.

## 3. MVP

### Included

- Focus, short break, and long break, with configurable durations
- Start, skip break, abandon focus, log interruption
- Minutes remaining on the toolbar badge
- Sound when a phase ends; optional system notification
- Progress toward the long break, such as "Session 3 of 4"
- Summary for today and the last 7 days
- First-run data disclosure with consent
- Delete all data

### Excluded

Site blocking, tasks, free-text notes or labels, pause, accounts, sync, analytics, export, ambient sounds, and any connection to the time tracker.

### Possible later

Undo last interruption, Spanish UI, data export, keyboard shortcuts.

Do not add code, permissions, or settings for these now.

## 4. Behavior

### 4.1 First run

- Until the user accepts, the popup and the settings page show only the disclosure screen. No timer runs and nothing is stored. If data with an older consent exists, the settings page also offers "Delete all data".
- The screen states what is stored (settings, current timer and cycle progress, session times, planned length, outcomes, interruptions, and the acceptance itself), why, that it stays in this browser, and when it is deleted: on request, when the extension is removed, or, for sessions more than 90 days old, automatically the next time the extension runs. It links to the privacy policy.
- Consent requires an explicit click on a clearly labeled button. Store the acceptance time and the disclosure version.
- The service worker enforces consent, not only the popup. Without it, every timer command is rejected and nothing is written.
- Data saved without any consent, as M2 did, is deleted when the service worker starts.
- Accepting names the version that was shown. Any version other than the current one is rejected. Accepting the current version again changes nothing.
- Changing only the name does not change the version.
- If data practices change, increase the version and ask again. Until the user accepts, the saved data is kept but not used, commands are rejected, and only the 90-day deletion and "Delete all data" change it.

### 4.2 Phases

| State | Meaning | Available actions |
|---|---|---|
| `idle` | Nothing running; next phase suggested | Start the suggested phase; if it is a break, also skip it |
| `focus` | Focus running | Log interruption, abandon |
| `shortBreak`, `longBreak` | Break running | Skip |
| `needsReview` | Focus ended while the browser or computer was unavailable | "Yes, it counts" / "No" |

- Phases never start automatically. When one ends, the popup suggests the next.
- After a completed focus session, suggest a short break, or a long break after every 4 completed sessions.
- After an abandoned focus session, including a "No" in review, suggest focus.
- A break suggested on an earlier local day is replaced by focus. A break earned after midnight, by a session that started the day before, is still suggested.
- When a break is suggested, show both "Start break" and "Skip break". Skipping it suggests focus.
- Abandoned sessions do not advance the cycle. The cycle resets after a long break, when a long break is skipped (before or after it starts), and on a new local day.
- A session that crosses midnight counts toward the cycle of the local date on which it started, not the new day's cycle.
- There is no pause.
- A click applies only to what the user was looking at. If the phase already ended or the suggestion changed, the click is rejected and the popup shows the current state.
- The second click of a double-click must not press a button that appears in the same place. This includes the buttons shown after "Agree and continue", "Delete all data", and "Delete everything".
- The popup always shows the progress toward the long break: "Session 3 of 4" for focus (suggested, running, or in review), "2 of 4 sessions done" for a short break, and "All 4 sessions done" for a long break. On a new local day, suggested focus shows "Session 1".
- A long break must look clearly different from a short one without relying on color: a frame, an icon, a larger title, and buttons that name the type of break.
- Changed durations apply from the next phase. A changed "Sessions before long break" applies at once, also to a running focus session.
- If it is lowered during a cycle, the next completed session earns the long break. The progress shows that session as the last one, such as "Session 2 of 2", and the saved count does not change, so raising the number restores the position.
- A break that is already suggested or running does not change. A long break shows the sessions really completed, such as "All 4 sessions done", whatever the new number is.

### 4.3 Interruptions

- Two buttons during focus: **Me** (`self`) and **Someone else** (`external`).
- One click records the type and time. The timer continues and the popup confirms the new count.
- A session may have any number of interruptions.
- Interruptions are kept for both completed and abandoned sessions.

### 4.4 Late endings

A phase ends late when it is processed more than 2 minutes after its scheduled end, for example because the laptop slept or Chrome was closed.

- **Focus:** enter `needsReview`, show `?` on the badge, and play no sound. "Yes" saves it as completed, with the scheduled end as its end time. "No" saves it as abandoned, also with the scheduled end as its end time.
- **Break:** return to `idle` silently.
- **Both:** play no sound and show no notification.
- The user must answer before starting another phase.
- A session that started more than 90 days ago is discarded instead of waiting for an answer, and the timer returns to `idle` with focus suggested.

A phase that reaches its scheduled end uses that time as its end time, even when it is processed later. A session abandoned early uses the time of the click.

**Known limitation:** if the computer sleeps and wakes, or Chrome is closed and reopened, before the scheduled end, the timer continues by clock time and the session can count as completed. Detecting sleep needs the `idle` permission, which is outside the MVP.

### 4.5 Alerts

- **Badge:** minutes remaining, rounded up, and empty when idle. Focus and breaks use different colors, but color is not the only cue in the popup.
- **When:** sound and notification only announce a focus session or break that reached its end on time (section 4.4). Skipping and abandoning are silent. They come after the change is saved, and a failure never affects the saved data.
- **Sound:** on by default, can be turned off. `scripts/sound.ts` generates the audio file, so it contains no third-party material. The settings page can play it at any time.
- **Notification:** off by default. Turning it on requests the optional permission from that click. If denied, the setting stays off and everything else works.
  - The permission is the setting. It is not stored, so the two cannot disagree. Turning it off removes the permission.
  - It says only what ended and what comes next, and makes no sound of its own.
  - There is at most one: a new one replaces the old one. Clicking it only closes it. It is cleared when the next phase starts.
  - If the permission is removed from outside the settings page while the page is open, the page says so. It does not after the user turns the setting off or deletes all data.
  - Chrome cannot tell whether the system blocks its notifications, so the page offers a test and explains where to look on a Mac.

### 4.6 Summary

For today and the last 7 days (including today), show:

- Completed focus sessions
- Abandoned focus sessions
- Interruptions: total, Me, Someone else

A session and all its interruptions belong to the local date on which the session started. "Last 7 days" means today and the 6 local dates before it, not 168 hours. Dates use the computer's current time zone. Running sessions and sessions in review are not counted. With no sessions in the last 7 days, show a short empty state.

### 4.7 Settings

| Setting | Default | Range |
|---|---|---|
| Focus | 25 min | 1-90 |
| Short break | 5 min | 1-30 |
| Long break | 15 min | 1-60 |
| Sessions before long break | 4 | 2-8 |
| Sound | On | On / Off |
| System notification | Off | On / Off |

Settings are on a separate page that opens in a tab, from the "Settings" button in the popup or from Chrome's own "Options".

- The four numbers are saved together with "Save". Sound and notification change at once.
- Only whole numbers in the range are accepted. The page explains the error, the service worker checks again, and nothing is corrected silently.

**Delete all data** asks for confirmation, stops any timer, clears storage and alarms, clears the notification, removes the optional permission, and returns to the first-run screen.

- It is at the bottom of the settings page. In 0.4.0 it was at the bottom of the popup.
- Data is deleted first. If removing the permission fails, the next `reconcile` tries again.
- A running session, or one in review, is discarded, not saved as abandoned.
- It uses the same queue as every other change. Commands before it finish and are then deleted; commands after it find no consent and are rejected.
- The confirmation opens below the button, which stays in place, and the two never overlap horizontally, so a second click cannot press "Delete everything" even if the page scrolls. Keyboard focus moves to "Cancel".

## 5. Technical design

### 5.1 Stack

Manifest V3, React, TypeScript (strict), Vite, Vitest, ESLint. Ask before adding any other runtime dependency.

`minimum_chrome_version`: 116, because `runtime.getContexts()` is used to manage the offscreen document.

`default_locale`: `en`.

### 5.2 Permissions

| Permission | Type | Reason | Install warning |
|---|---|---|---|
| `storage` | Required, added in M2 | Settings, timer state, history | None |
| `alarms` | Required, added in M2 | End phases, update badge | None |
| `offscreen` | Required, added in M5 | Play the bundled sound | None |
| `notifications` | Optional, added in M5 | System notification | Shown when the user enables it |

No host permissions, no content scripts, no `tabs`. Declare a permission only in the milestone that uses it. M1 declares none.

### 5.3 Components

- **Service worker:** owns the timer and is the only writer of storage. It processes changes one at a time so rapid clicks are not lost, and confirms a command only after saving it.
- **Popup:** reads state and sends commands. Start and skip name the suggested phase; commands on a running or reviewed session send its `sessionId`. It calculates the visible countdown from `endsAt`.
- **Settings page:** reads state and sends commands, like the popup. It also requests and removes the optional permission.
- **Offscreen document:** plays the sound and closes itself. It is created for each sound and receives no messages.
- **Storage access:** only `src/storage.ts` uses `chrome.storage`, so encryption could be added there (section 5.6). Lint enforces this.
- **Timer logic:** pure functions that receive the current time as an argument, with no Chrome API calls, so they can be unit tested.

### 5.4 Timer reliability

- Store the scheduled end time (`endsAt`), never a decreasing counter. The service worker can stop at any time.
- Use one alarm for the phase end and one repeating alarm, every minute, for the badge.
- Run one `reconcile(now)` function when the service worker starts, when Chrome starts, on every alarm, when the popup opens or its countdown reaches zero, and before every command. It ends overdue phases, applies section 4.4, recreates missing alarms, and updates the badge.
- Apply the new-day rule in section 4.2 again after each command.
- `reconcile` must be idempotent: repeated calls never save a session twice.
- Do not pass `persistAcrossSessions` to `alarms.create()`. It requires Chrome 150, and `reconcile` already covers missing alarms.

### 5.5 Data model

All data lives in `chrome.storage.local` under one key, so a session and the timer state are always saved together.

```ts
type InterruptionKind = "self" | "external";

interface Interruption {
  at: number; // epoch ms
  kind: InterruptionKind;
}

interface SessionRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  plannedMinutes: number;
  outcome: "completed" | "abandoned";
  interruptions: Interruption[];
}

type RunningPhase = "focus" | "shortBreak" | "longBreak";

interface ActivePhase {
  sessionId: string;
  startedAt: number;
  endsAt: number;
  plannedMinutes: number;
  interruptions: Interruption[];
}

type TimerState =
  | { status: "idle"; next: RunningPhase; since: number }
  | ({ status: "running"; phase: RunningPhase } & ActivePhase)
  | ({ status: "needsReview"; phase: "focus" } & ActivePhase); // breaks never need review

// The notification setting is the Chrome permission, so it is not here (section 4.5).
interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  sound: boolean; // added in 0.5.0
}

interface StoredData {
  schemaVersion: 1;
  consent: { version: number; acceptedAt: number } | null;
  settings: Settings; // section 4.7
  timer: TimerState;
  cycle: { completed: number; localDate: string };
  sessions: SessionRecord[];
}
```

- `since` is the scheduled end when a phase reached its end, including after a review, and the click time otherwise.
- Data from 0.4.0 has no `sound`. It is read as on and written with the next change. `schemaVersion` stays 1, because nothing else changes and 0.4.0 can still read the data.
- Breaks are not stored in history.
- Nothing is stored before consent, so saved data always has a `consent` value. `null` only appears in data from M2.
- Delete sessions that started more than 90 × 24 hours ago on every `reconcile`, including a session waiting for review. Deletion happens only when the extension runs, so it is not exact to the day; the disclosure and privacy policy must say so.

### 5.6 Security and code rules

- Bundle all code and assets. No remote code, `eval`, or CDN.
- No `fetch`, `XMLHttpRequest`, WebSocket, or similar calls.
- Minification is allowed; obfuscation is not.

**Decision: stored data is not encrypted (2026-12-29).** The [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) (question 9) says user data must be "stored at rest using a strong encryption method". The extension would have to keep the key in the same browser profile as the data, so encryption would add little protection. The privacy policy says the data is not encrypted.

- **Risk:** this is our reading, not a confirmation from Google. A reviewer could reject the extension for it in M4.
- **If that happens:** add encryption in `src/storage.ts` and update the policy.

### 5.7 Language and accessibility

- English UI. Keep all visible text in `_locales/en/messages.json` so it can be translated later.
- All actions work with the keyboard, with visible focus and accessible names. If a view change removes the focused button, the focus moves to the new title.
- The popup and the settings page work at 200% zoom.
- Text meets WCAG 2.1 AA contrast. Screen readers hear phase changes, not every second.

## 6. Quality

**CI on every PR:** lint, type check, unit tests, production build, permission check, and an uploadable ZIP as an artifact. The permission check fails if the built manifest differs from the approved list for that milestone. It covers `permissions`, `optional_permissions`, `host_permissions`, `optional_host_permissions`, and `content_scripts`.

- CI also fails if the production build contains the short durations used for manual tests. They exist only in a separate build, `dist-fast`.
- Sample sessions for testing the 7-day and 90-day limits are in `scripts/manual/`. No extension code may import them, and they run only in the fast build.
- The CI check is required on `main`, so a failed check prevents merging.
- The approved list is in the repository. A PR that changes it must say so, and Luis reviews the change.
- The ZIP has `manifest.json` at its root and includes the icons. Upload the one from the CI run on `main`, never one from a PR.
- Tests check the size of every icon and store image, the length of the short description, and that `store/listing.md` matches the extension.

**Required unit tests**

- Every transition in section 4.2, including the long break cycle
- `reconcile` on time, late, repeated, and with missing alarms
- Interruptions on completed and abandoned sessions
- Summary totals around local midnight and the 7-day limit
- 90-day deletion, including a session waiting for review
- Consent: every command rejected without it, repeated acceptance, and data saved by M2
- "Delete all data" with a running timer, queued commands, and failures
- Cycle progress in every state
- Commands that no longer match the current state
- Settings: limits, rejected values, and data saved by 0.4.0
- Progress when "Sessions before long break" is lowered and raised during a cycle
- Sound and notification: once for each phase that ends on time, and none otherwise
- One notification at a time, cleared by a click and when the next phase starts
- When the settings page says that Chrome removed the permission

**Required manual tests in Chrome**

- Close the popup during a session; it still ends on time
- Stop the service worker during a session; it still ends on time
- Close and reopen Chrome before and after the scheduled end
- Sleep the laptop past the scheduled end
- Click the interruption buttons rapidly; every click counts
- Double-click Start and Skip; the button that appears next is not pressed
- Delete all data from the settings page during a session
- Double-click "Delete all data" and "Agree and continue"; the button that appears next is not pressed
- View both breaks in grayscale; they still look different
- Open the privacy policy from the extension
- Hear the sound with the popup closed and the service worker stopped
- Allow, deny, and later remove the notification permission, and block Chrome's notifications in macOS
- Use the popup and the settings page with only the keyboard, with VoiceOver, and at 200% zoom

**Update tests before each upload**

- `npm run test:update` builds the previous version from its tag, updates it to the current build during a session, confirms that the new service worker is running, and compares the data.
- Repeat the update with packed extensions, because an unpacked one accepts new permissions without asking.

## 7. Chrome Web Store requirements

Reviewed on 2026-12-23; all pages reviewed again on 2026-12-29. Check the official pages again before each submission.

### 7.1 Privacy

- Storing data only on the device still counts as handling user data. A privacy policy is required.
- Disclosure and consent must appear inside the extension. The store description is not enough. The program policies also say "prior to installation", so the store description discloses the data too.
- Since August 2026, all data collection must be prominently disclosed, even when it is closely related to the single purpose.
- **Data category: "User activity" only,** because the extension records when the user clicks its buttons. Google's public pages do not list the categories, so Luis confirms the label in the dashboard. Do not select "I do not collect any user data".
- The privacy policy, dashboard answers, and actual behavior must match.
- The policy goes live when a PR is merged, but the new version only after its review. Until then the policy must be true for both, so it names the version when they differ.
- **M5 does not change the disclosure or its version (2026-12-30).** Whether the sound is on is one more timer setting, and the purpose, place, retention, and sharing stay the same. The system may keep a copy of a notification, so the settings page says it next to that setting and the policy says it too.
- Publish the policy with GitHub Pages from `main` and `/docs` in this repository, which is public. It must not contain a personal email; the contact is GitHub Issues. Include what is stored, why, retention, deletion, that nothing is shared, and a statement of compliance with the Limited Use requirements.

### 7.2 Listing

- All text and answers are in `store/listing.md`, in dashboard order. Describe only features that work in the submitted version, and use no keyword more than 5 times.
- Name, detailed description, category (Workflow & Planning), and language
- Store icon: 128x128 PNG, with artwork of about 96x96 and transparent padding
- At least 1 screenshot, up to 5: 1280x800, square corners, no padding. `npm run store:images` makes them from the real popup in the production build, with sample data.
- Small promo image: 440x280. Optional, but listings without it appear after those that have it. Google reviews it only for public items, so in M6.
- Icon: a mask on a teal square. At 16 and 32 px, both eyes stay visible above the minutes badge.
- Support URL: GitHub Issues

### 7.3 Permission justifications

The text for the dashboard is in `store/listing.md`. Requesting a permission before it is used is not allowed.

- **storage:** Saves the user's settings, current timer, and focus history on their device.
- **alarms:** Ends focus sessions and breaks on time and updates the minutes on the badge.
- **offscreen:** Plays a short bundled sound when a session or break ends.
- **notifications (optional):** Shows a system notification when a session or break ends, only if the user turns it on.

### 7.4 Naming

The name is "Focus Culprit". The repository and the policy address keep "focus-timer". A search on 2026-12-29 found no store item with this name. That is not a legal check; Luis searches the trademark offices before M6.

Do not use "Pomodoro", variations of it, or tomato imagery in the name, icon, listing, UI, or screenshots. The owner of the mark states that using it in an app's name, subtitle, or description requires a license. Use "focus timer", "focus session", and "break".

### 7.5 Account tasks (Luis only)

- [ ] Choose a dedicated Google account; its email cannot be changed later
- [ ] Turn on 2-Step Verification
- [ ] Register and pay the one-time fee
- [ ] Set the public publisher name and verify the contact email
- [ ] Add trusted tester accounts

## 8. Milestones

One milestone per branch and PR. Claude Code proposes a plan first and waits for approval. Luis tests in Chrome and merges.

Every version submitted to the store gets a tag on the exact commit of `main` that was submitted, such as `v0.4.0`.

### M1. Foundation

Repository, build, minimal popup, service worker, CI, ZIP artifact, README.

**Done when:** the ZIP from CI loads in Chrome, no warnings appear, and CI blocks an unapproved permission.

### M2. Reliable timer and interruptions

Phases, `reconcile`, alarms, badge, interruptions, late endings, session storage. Uses default durations. For local testing only, because consent arrives in M3, which deletes this data. The summary, 90-day deletion, and "Delete all data" tests belong to M3.

**Done when:** section 6 tests for these features pass, including stopping the service worker and sleeping the laptop.

### M3. Privacy and summary

First-run consent, delete all data, 90-day deletion, summary, cycle progress, a distinct long break, and the privacy policy.

**Done when:** no session data exists before consent, deletion leaves nothing behind, the summary shows correct totals, and the policy matches the behavior.

**After the merge:** Luis sets GitHub Pages to `main` and `/docs`, and the policy link is tested from the extension. It must work before M4 starts.

### M4. Private store submission

Final name, icon, screenshots, listing text, privacy answers, submission with **Private** visibility to trusted testers. The listing describes only features that already work.

**Done when:** the extension is approved and installed from the store on Luis's computer. The PR can be merged earlier, because the ZIP comes from `main`. Work on M5 may start during review.

### M5. Complete MVP

Settings, sound, optional notification, accessibility pass. Released as an update to the private item.

**Merge only after** 0.4.0 is approved and installed, because the live policy comes from `main`.

**Done when:** all of section 3 works and the update installs over the M4 version without losing data.

### M6. Public release

Trademark search, final assets, policy check, change to **Public**.

**Done when:** the public listing is live and a person outside the project can install it.

## 9. Working rules for Claude Code

1. Read this file before planning. If something is unclear or conflicts, ask.
2. Work only on the approved milestone.
3. Never merge, publish, or submit to the store.
4. Code, comments, commits, and documentation are in English.
5. Each PR explains what changed, why, how to test it in Chrome, and any React or TypeScript concept that is new in the codebase, in plain terms.
6. If the implementation needs to differ from this SPEC, propose the SPEC change in the same PR.

## 10. Open items

| Item | Needed by |
|---|---|
| Store review risk: stored data is not encrypted (section 5.6) | M4 |
| Trademark search for "Focus Culprit" | M6 |
| Confirm the "User activity" label in the dashboard | M4 |

## 11. References

- [Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
- [Publish in the Chrome Web Store](https://developer.chrome.com/docs/webstore/publish)
- [Review process](https://developer.chrome.com/docs/webstore/review-process)
- [Listing information](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)
- [Images](https://developer.chrome.com/docs/webstore/images)
- [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [Policy changes, July 2026](https://developer.chrome.com/blog/cws-policy-updates-2026)
- [Dashboard changes, December 2026](https://developer.chrome.com/blog/cws-updates-dec-2026)
- [Permissions list](https://developer.chrome.com/docs/extensions/reference/permissions-list)
- [Options page](https://developer.chrome.com/docs/extensions/develop/ui/options-page)
- [Notifications API](https://developer.chrome.com/docs/extensions/reference/api/notifications)
- [Permissions API](https://developer.chrome.com/docs/extensions/reference/api/permissions)
- [Permission warnings](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings)
- [Update lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle)
- [Alarms API](https://developer.chrome.com/docs/extensions/reference/api/alarms)
- [Offscreen API](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
- [Pomodoro trademark licensing](https://www.pomodorotechnique.com/?p=162)
