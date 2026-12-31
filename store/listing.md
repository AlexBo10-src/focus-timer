# Chrome Web Store dashboard answers

For version 0.5.0. The sections follow the order of the dashboard. Copy only the text inside the blocks.

**⚠️ CONFIRM** marks an answer to check on the screen, because Google's public pages do not show the exact field or label. If the screen does not match, stop and ask before you choose.

Do not write emails, tester addresses, or account details in this file. Enter them only in the dashboard.

## 1. Package

Upload `focus-culprit-extension.zip` from the CI run on `main`. Do not unzip it.

The dashboard reads these two fields from the package, so they cannot be edited there.

### Title

```text
Focus Culprit
```

### Summary

```text
A focus timer that shows what interrupts you. Log each interruption as "Me" or "Someone else" and review your last 7 days.
```

## 2. Store listing

### Description

```text
Focus Culprit is a focus timer that helps you see what interrupts you.

Start a session. When something distracts you, click "Me" or "Someone else". The countdown keeps going, and the interruption is saved with its time.

WHAT YOU CAN DO
• Rest between sessions: a short break, or a long one after completing 4
• Choose your own lengths for focus and breaks
• Hear a short sound when time is up, or turn on a notification
• See the minutes left on the toolbar icon
• Follow your progress toward the long break, such as "Session 3 of 4"
• Compare today with the last 7 days: what you completed, what you abandoned, and who interrupted you
• Decide whether your work counts if Chrome was closed or your computer was asleep at the end

GOOD TO KNOW
• It starts with 25 minutes of focus, 5 for a short break, and 15 for a long one. Change them in Settings
• Notifications are off until you turn them on and Chrome asks for your permission
• Nothing starts on its own. You choose when to work and when to rest

YOUR DATA
The extension saves your settings, the current timer and your progress, when each session started and ended and its result, your interruptions, and your agreement to the privacy notice. It asks for your agreement before saving anything.

Everything stays in Chrome on your computer. Nothing is sent to the developer or anyone else. There are no accounts, ads, or analytics. Records more than 90 days old are deleted the next time the extension runs, and you can delete everything in Settings whenever you want.
```

### Category

⚠️ CONFIRM: it may appear under a "Productivity" group.

```text
Workflow & Planning
```

### Language

⚠️ CONFIRM: it may appear as "English" or "English (United States)". Either is correct.

```text
English
```

### Graphic assets

| Field | File |
|---|---|
| Store icon | `public/icons/icon-128.png` |
| Global promo video | Leave empty |
| Screenshots, in this order | `store/images/1-focus.png`, `2-summary.png`, `3-settings.png`, `4-review.png`, `5-privacy.png` |
| Small promo tile | `store/images/promo-440x280.png` |
| Marquee promo tile | Leave empty |

### Official URL

Leave it as "None".

### Homepage URL

```text
https://alexbo10-src.github.io/focus-timer/
```

### Support URL

```text
https://github.com/AlexBo10-src/focus-timer/issues
```

### Mature content

No.

## 3. Privacy

### Single purpose description

```text
A focus timer that helps you see what interrupts your focus.
```

### storage justification

```text
Saves the user's timer settings, current timer, progress, focus sessions, interruptions, and consent on their device. Without it, the timer and history would be lost when the popup closes or the service worker stops.
```

### alarms justification

```text
Ends focus sessions and breaks on time and updates the minutes on the toolbar badge while the popup is closed and the service worker is stopped.
```

### offscreen justification

```text
Plays a short bundled sound when a focus session or break ends. The service worker cannot play audio.
```

### notifications justification

⚠️ CONFIRM: it is an optional permission, so the dashboard may not ask for it. If it does not, skip it.

```text
Optional. Shows a system notification when a focus session or break ends, only if the user turns it on in Settings.
```

### Are you using remote code?

⚠️ CONFIRM the wording. The answer is **No**: all code is inside the package. If it asks for a justification anyway, leave it empty.

### Data usage

⚠️ CONFIRM: read the description next to each category before you choose. Select only this one:

- [x] **User activity.** The extension saves when the user clicks its timer and interruption buttons.

Leave these empty:

- [ ] Personally identifiable information
- [ ] Health information
- [ ] Financial and payment information
- [ ] Authentication information
- [ ] Personal communications
- [ ] Location
- [ ] Web history
- [ ] Website content

Google plans to add two options in January 2027. Check whether they are there and whether the text changed. Leave both empty:

- [ ] I do not collect any user data: not true, because data saved only on the device also counts
- [ ] Other user data: it is for data that leaves the device, and none does

### Certifications

⚠️ CONFIRM the wording. All three are true, so select them all:

- [x] Data is not sold to third parties, outside of the approved use cases
- [x] Data is not used or transferred for purposes unrelated to the item's core functionality
- [x] Data is not used or transferred to determine creditworthiness or for lending purposes

### Privacy policy URL

```text
https://alexbo10-src.github.io/focus-timer/privacy/
```

## 4. Distribution

⚠️ CONFIRM the wording of each option.

| Field | Answer |
|---|---|
| Payments | Free, with no in-app purchases |
| Visibility | **Private**, only trusted testers from the publisher settings |
| Google Groups | None |
| Regions | All regions |

## 5. Test instructions

This tab is optional. ⚠️ CONFIRM: leave the username and password empty, and check whether the text fits.

```text
No account or payment is needed.
1. Click the toolbar icon, read the notice, and click "Agree and continue". Nothing is saved before this.
2. Click "Start focus". The icon shows the minutes left.
3. Click "Me" and "Someone else". The count changes.
4. Click "Abandon session" to end early. The summary shows it.
5. Click "Settings" at the bottom of the popup. It opens in a new tab. Set Focus to 1 and click "Save". Start focus again: after 1 minute a sound plays and a break is suggested.
6. Optional: in Settings, select "Show a notification when a session or break ends", allow it, and click "Send a test notification".
7. At the bottom of Settings, click "Delete all data", then "Delete everything". All data and the optional permission are removed and the notice returns.
The extension makes no network requests. The privacy policy link opens a web page.
```

If there is a shorter limit, use this:

```text
No account needed. Click the icon, then "Agree and continue" and "Start focus". Click "Me" or "Someone else" to log an interruption. "Abandon session" ends early. "Settings" opens a tab with the lengths (set Focus to 1 to hear the sound in 1 minute), the optional notification, and "Delete all data".
```

## 6. Submit

⚠️ CONFIRM before you click **Submit for review**: the visibility is **Private**, and the dashboard shows no warnings. Leave automatic publishing after the review on.
