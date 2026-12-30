---
name: setup
description: Prepare a project for dev-flow by drafting its CLAUDE.md and settings from what the project contains, asking only for what it does not show. Writes nothing without approval.
argument-hint: "[anything dev-flow should know about this project]"
disable-model-invocation: true
---

# setup

Notes from the developer: $ARGUMENTS

Prepare this project for dev-flow. Change no product code. Never open an env file; use its example file.

## 1. Read what is there

Read `CLAUDE.md`, `.claude/settings.json`, any files in `.claude/rules/`, and the README. What they already say stays. You add to these files; you never replace them.

If `CLAUDE.md` already has every section of the [template](../../templates/CLAUDE.md) and `.claude/settings.json` already has the [settings template](../../templates/settings.json), only look for gaps: a TODO that is left, a command that no longer exists in the project, a missing setting, `ask` rules for `git commit` or `git push`. Report those, propose the fix for each, and go to step 5. If there are none, say so and stop.

## 2. Find the facts

- **Platform and commands.** Work out whether the project is [web](../dev-flow/platforms/web.md), [mobile](../dev-flow/platforms/mobile.md) or [desktop](../dev-flow/platforms/desktop.md), and use the detection table in that file. Write down a command only if the project defines it: a manifest script, an installed binary or a documented step. Note where each one came from.
- **Conventions.** Run `thalia-dev-flow:researcher` agents in parallel, one question each: how the code is layered and where business logic lives; how errors and input validation are handled; how tests are named, placed and set up. Skip a question that does not fit the project. Ask for the files behind each answer.
- Keep a convention only if at least three files show it and it differs from the framework's defaults. When the code does it two ways, do not pick one; ask in step 3.
- An agent report counts only if it ends with `STATUS: PASS`. Otherwise treat its question as unanswered.

## 3. Ask for the rest

In one batch, ask only what the project does not show. Usually: where the test logins are documented, the steps of the main user journey, the ticket ID format, the branch rule, non-production hosts, and commands that must never be run. Never ask for a password. "I don't know" is a valid answer and stays a TODO.

## 4. Show the draft

Show both files as they would be after the change, marking what is new:

- `CLAUDE.md`, following the template's sections. Keep it short: only what cannot be found by reading the repository. Give the files behind each convention in the chat, not in `CLAUDE.md`.
- `.claude/settings.json`, merged with the settings template. Keep every existing key and value. If one conflicts with the template, show both and ask. Under `permissions.allow`, add the lines for the commands found in step 2, following the table in the [team guide](../../docs/dev-flow.md). Allow test, lint and type-check commands only, and never `dev-flow-run *` on its own. If the project has `ask` rules for `git commit` or `git push`, say that the plugin's hook already guards both and that these rules make `build` prompt at the end; removing them is the developer's choice.

Then stop and wait for approval.

## 5. Write and prove

1. Write only what was approved.
2. Offer to run the lint, type-check and test commands once. Quote the end of each output. A failing test is information, not something to fix here. If a command itself does not work, correct the entry or turn it back into a TODO, and say which.
3. Finish with the TODOs that remain and what each one blocks, for example "no test logins: qa cannot test pages behind a login". Do not commit.
