# Focus Culprit

A Chrome extension: a focus timer that helps you see what interrupts your focus.

It is in early development. It has a timer, an interruption log, a summary, and a settings page. Nothing is stored until the user agrees to the notice on the first-run screen. See [SPEC.md](SPEC.md) for the full scope and milestones.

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

To use the build from CI, open the CI run on GitHub, download `focus-culprit-extension` under **Artifacts**, unzip it, and select the unzipped folder.

## Test with short durations

`npm run build:fast` creates a separate build in `dist-fast` that starts with 2-minute focus sessions, 1-minute short breaks, and 2-minute long breaks. Load that folder the same way. Its name ends in "(FAST TEST)", and Chrome keeps its data separate from the normal build.

To see the saved data, right-click the popup, choose **Inspect**, and run this in the console:

```js
(await chrome.storage.local.get()).data
```

### Test the update from the previous version

`npm run test:update` builds the last tagged version and the current one, and updates the first to the second during a session in a temporary Chrome profile. It fails if the old service worker is still running, if any data changes, or if Chrome would show a permission warning.

An unpacked extension accepts new permissions without asking, so also update a packed one with the [Extension Update Testing Tool](https://github.com/GoogleChromeLabs/extension-update-testing-tool) in Chromium.

### Test the 7-day and 90-day limits

`scripts/manual/sample-sessions.js` replaces the saved sessions with samples at both limits. It runs only in the fast build, and no build contains it.

1. Load `dist-fast`, agree to the notice, and make sure no timer is running.
2. Right-click the popup, choose **Inspect**, and paste the whole script into the console. Chrome may ask you to type `allow pasting` first.
3. Compare the summary with the totals that the script prints.

## Delete the data

Open **Settings** from the bottom of the popup. **Delete all data** is at the bottom of that page. It also removes the optional notifications permission.

## Sound

`npm run sound` creates `public/sounds/phase-end.wav`. The script calculates every note, so the file has no third-party material or license.

## Privacy policy

The policy is in `docs/privacy/index.html`. GitHub Pages publishes the `docs` folder of `main`. If the data practices change, update the policy and the first-run screen, and increase `DISCLOSURE_VERSION` in `src/core/consent.ts`.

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
| `npm run sound` | Creates the sound that plays when a phase ends |
| `npm run test:update` | Tests the update from the last tagged version |
| `npm run store:icons` | Creates the PNG icons from `icons/`, and `screenshots/icon-preview.png` |
| `npm run store:images` | Builds `dist` and creates the images in `store/images` |

CI runs all of these except `dev`, `build:fast`, `sound`, `test:update`, and the `store` commands on every pull request.

## Chrome Web Store

`store/listing.md` has the text for every dashboard field, in order. `store/images` has the screenshots and the promo tile.

The `store` commands and `test:update` need Google Chrome. They use a temporary profile with sample data. If Chrome is not in the default macOS location, set `CHROME_PATH`. Run `npm run store:images` again when the popup or the settings page changes.

Upload the ZIP from the CI run on `main`, without unzipping it. Every upload needs a higher `version` in `public/manifest.json`. After submitting it, tag the exact commit, such as `v0.4.0`, and push the tag.

## Permissions

`scripts/approved-manifest.json` lists the approved permissions, host access, and content scripts. The check fails if the built manifest differs. Change the list only when SPEC.md allows it for the current milestone.
