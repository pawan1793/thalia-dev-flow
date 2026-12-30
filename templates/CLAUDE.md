# TODO: project name

Copy this file to the root of the project as `CLAUDE.md` and replace every TODO. Keep it short: write down only what cannot be found by reading the repository. If the project already has a `CLAUDE.md`, merge these sections into it.

## Stack

TODO: framework and version, language version, database, anything unusual.

## Commands

| Task | Command |
|---|---|
| Install | TODO |
| Run the app locally | TODO |
| Lint | TODO |
| Type check or static analysis | TODO |
| Run all tests | TODO |
| Run one test file | TODO |
| End-to-end tests | TODO, or "none" |

## Running the app

TODO: what must be running first (database, queue, Vite), the local URL, and how to tell it is ready.

Non-production hosts the qa agent may open besides localhost: TODO, or "none".

## Test logins

TODO: where the test accounts are documented, for example a password manager entry or a seeder. Never write passwords in this file.

## Main user journey

TODO: the steps of the app's core flow, as a user would do them. The qa agent runs this as "the app's main user journey".

## Conventions

TODO: only what differs from the framework's defaults, such as where business logic lives, naming, or how errors are reported.

## Do not

- TODO: files or folders that must not be edited, such as generated code or vendored packages.
- TODO: commands that must not be run, such as anything that resets a shared database.

## Commits

Branches: TODO: the naming rule, for example `<type>/<TICKET-ID>-<short-name>`, or "commit on main". dev-flow creates a branch when it starts on `main` or `master`, unless this line says to commit there. `build` always works on a branch.

Format: `<TICKET-ID> <type>: <summary>`, where the ID is the intrackr ticket and the type is `feat`, `fix`, `refactor`, `test`, `docs` or `chore`. TODO: confirm the intrackr ID format, for example `ABC-123`.
