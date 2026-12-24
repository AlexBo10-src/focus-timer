# Focus timer

A Chrome extension: a focus timer that helps you see what interrupts your focus.

It is in early development. The popup opens, but the timer does not exist yet. See [SPEC.md](SPEC.md) for the full scope and milestones.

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

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Rebuilds `dist` when a file changes |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit tests |
| `npm run build` | Creates the production build in `dist` |
| `npm run check:manifest` | Compares the permissions in `dist` with the approved list |

CI runs all of these except `dev` on every pull request.

## Permissions

`scripts/approved-manifest.json` lists the approved permissions, host access, and content scripts. The check fails if the built manifest differs. Change the list only when SPEC.md allows it for the current milestone.
