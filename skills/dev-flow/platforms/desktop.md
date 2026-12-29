# Desktop

Covers Electron. Nothing here has been run against one of the team's desktop projects yet, so items marked TODO need confirming there.

## Find the commands

The project's `CLAUDE.md` wins. Otherwise use only commands that exist in the project.

| Signal in the project | Stack | Where the commands are |
|---|---|---|
| `electron` dependency in `package.json` | Electron | The `scripts` block: `test`, `lint`, `typecheck`, and the run script, usually `start` or `dev`. Packaging is configured in `electron-builder.*` or `forge.config.*`. |

## Testing

- Unit tests for the main and renderer processes run through the tester agent.
- The qa agent drives a web browser only and cannot attach to the Electron window. If the renderer can be served on a local URL by the project's dev script, qa can exercise that page; anything that needs the main process is then untested.
- For a change users can see, list the windows and steps under "check by hand" at stage 6 and say plainly what was not tested.
- TODO: if the project has Playwright tests that launch Electron, add the command here and have the tester extend them.

## Desktop points for the plan and the review

- A change to the main process, the preload script, IPC channels, auto-update, file-system access or code signing is high risk.
- The renderer keeps `contextIsolation` on and `nodeIntegration` off, unless the project already does otherwise.
- Each new IPC handler validates its input and exposes the smallest surface that works.
- Remote content is never loaded into a window that has access to Node.
- The change is considered on each operating system the app ships for, or the plan says which is out of scope.
- TODO: confirm how the team builds, signs and notarises releases, and whether a local packaged build should be checked before commit.
