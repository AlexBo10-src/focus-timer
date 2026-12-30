# Focus timer

A Chrome extension: a focus timer that helps you see what interrupts your focus.

It is in early development. The timer and the interruption log work with fixed durations. Do not publish this version: it stores sessions before asking for consent, which arrives in milestone M3. See [SPEC.md](SPEC.md) for the full scope and milestones.

## Set up

You need Node 26 or later and Chrome 116 or later.

```sh
npm ci
npm run build
```

## Load it in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist` folder.
3. After each new build, click the reload icon on the extension's card.

To use the build from CI, open the CI run on GitHub, download `focus-timer-extension` under **Artifacts**, unzip it, and select the unzipped folder.

## Test with short durations

`npm run build:fast` creates a separate build in `dist-fast` with 2-minute focus sessions and 1-minute breaks. Load that folder the same way. Its name ends in "(FAST TEST)", and Chrome keeps its data separate from the normal build.

To see the saved data, right-click the popup, choose **Inspect**, and run this in the console:

```js
(await chrome.storage.local.get()).data
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Rebuilds `dist` when a file changes |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run build` | Creates the production build in `dist` |
| `npm run build:fast` | Creates the build for manual tests in `dist-fast` |
| `npm run check:manifest` | Compares the permissions in `dist` with the approved list |
| `npm run check:build` | Fails if `dist` contains the short test durations |

CI runs all of these except `dev` and `build:fast` on every pull request.

## Permissions

`scripts/approved-manifest.json` lists the approved permissions, host access, and content scripts. The check fails if the built manifest differs. Change the list only when SPEC.md allows it for the current milestone.
