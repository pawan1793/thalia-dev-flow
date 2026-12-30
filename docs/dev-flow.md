# dev-flow: team guide

Type one request and get a tested, reviewed commit. dev-flow researches the change, plans it with you, writes it, tests it, reviews it and commits it. It stops for your approval twice: before it edits code, and before it commits.

There are two ways to run a request:

- **`dev-flow`** works with you: you approve the plan, then the finished change.
- **`build`** works on its own: you approve once, before any code, and get a draft pull request.

## Install (once per developer)

You need Claude Code, git, Node 18 or later, and Chrome for browser testing.

```
claude plugin marketplace add https://github.com/pawan1793/thalia-dev-flow.git
claude plugin install thalia-dev-flow@thalia
```

## Set up a project (once per project)

Run `/thalia-dev-flow:setup` in the project. It finds the commands and conventions, asks for what the code does not show, and drafts `CLAUDE.md` and `.claude/settings.json`. It adds to files that exist and writes nothing until you approve. Run it again later to find gaps and commands that no longer exist.

To do it by hand instead:

1. Copy `templates/CLAUDE.md` to the project root as `CLAUDE.md` and fill in every TODO. If the project already has one, merge the sections in. The commands, the test-login location and the main user journey matter most.
2. Merge `templates/settings.json` into the project's `.claude/settings.json`. It sets the model to `opus` for both planning and coding, and blocks env files. The plugin itself asks before commit and push, so leave `ask` rules for those out: they would also stop a `build` at the end.
3. Add the project's safe test and lint commands to `permissions.allow` so they run without a prompt. Examples:

| Stack | Lines to add |
|---|---|
| Any | `"Bash(dev-flow-check *)"`, `"Bash(dev-flow-diff*)"` |
| Laravel | `"Bash(php artisan test *)"`, `"Bash(vendor/bin/pint --test *)"` |
| Node | `"Bash(npm test *)"`, `"Bash(npm run lint *)"`, `"Bash(npm run typecheck *)"` |
| Python | `"Bash(pytest *)"`, `"Bash(ruff check *)"` |

dev-flow records its baseline, lint, type-check and test runs by wrapping them in `dev-flow-run`. Allow each command in that form too, for example `"Bash(dev-flow-run * -- npm test *)"`. Never allow `dev-flow-run *` on its own: it would let any command run without a prompt.

## Commands

| Type this | To |
|---|---|
| `/thalia-dev-flow:dev-flow <request>` | Start a task. Add the intrackr ticket ID if there is one. |
| `/thalia-dev-flow:dev-flow resume` | Continue the saved task, or start the next part of a large request. It always asks again before committing. |
| `/thalia-dev-flow:build <request>` | Build it from request to draft PR with one approval. |
| `/thalia-dev-flow:build resume` | Continue the build at its first closed gate. |
| `/thalia-dev-flow:setup` | Prepare a project, or check that its setup is still right. |
| `/thalia-dev-flow:research <question>` | Research the codebase and official docs, without changing code. |
| `/thalia-dev-flow:shopify-web-components <file>` | Review Shopify app UI files against the Polaris web component rules. Prints one `path:line - issue` per finding and changes nothing. |

## What happens

| Stage | What dev-flow does | You |
|---|---|---|
| 0 Classify | Works out platform, type, risk and size | Read the one-line summary |
| 1 Research and brief | Researches in parallel and writes a brief with testable acceptance criteria and the edge cases the request left out | |
| 2 Clarify and plan | Asks only what would change the plan, offers two or three approaches when there is a real choice, then shows the plan | Pick an approach; **approve the plan** |
| 3 Develop | Creates a branch if you are on `main` or `master`, runs the tests once as a baseline, has the tester write failing tests for a feature, then codes in small steps until they pass | |
| 4 Test and review | Tester and reviewer run in parallel; a finding that is wrong is disputed with evidence instead of being "fixed"; fixes get a second review of the fixes only, twice at most; then browser testing if users can see the change, with a phone-width check and Web Vitals for front-end changes | |
| 5 Definition of done | Runs lint, type check and tests through `dev-flow-run`, collects evidence for each criterion and runs `dev-flow-check` | |
| 6 Developer review | Shows changes, real test results, anything untested, the decisions it made for you, what it noticed but left alone, the review findings it deferred, and what to check by hand | **Approve or ask for changes** |
| 7 Commit | Stages files by name, commits, drafts a PR description, then asks whether to keep the branch or push and open a PR. Never pushes unless you say so, and never merges | Confirm the commit prompt |
| 8 Learn | Proposes a `CLAUDE.md` rule if a correction is likely to recur | |

A **quick** task (obvious, 1-2 files, normal risk) skips stages 1, 2, the baseline and the agents. Tests come before the code for a bug and for a feature on the full path; a refactor relies on the tests that exist. A **large** task is split into parts that can ship on their own. The split is saved, only the first part is done, and `resume` offers the next one. A **high-risk** task (auth, payments, personal data, database schema, public APIs, infrastructure) gets extra checks and rollback steps. Any developer may approve one, including its author, after confirming each checklist item at stage 6.

dev-flow stops and asks after 3 failed attempts, a scope change, a new dependency, any data deletion, or conflicting requirements.

## What a build does

| Gate | Opens when |
|---|---|
| 1 Spec | The brief has testable criteria, edge cases and what is out of scope |
| D Design | For a change users see: a clickable HTML mockup exists and the design reviewer passed it as it now is |
| 2 Plan | Every criterion has a test, the files and commands are listed, and **you approved** |
| 3 Tests | The tests were recorded failing before the code was written, and pass on the current files |
| 3.5 Review | The reviewer, the tester and, for a change users see, qa passed, and nothing has changed since |
| 4 Ship | Lint and types pass, `dev-flow-check` has nothing left that needs you, and the branch is the planned one, not `main` |

- **Your approval is the permission prompt** for `dev-flow-gate approve`. It lists the request, the risk, the criteria, the files and the commands. Check the risk: `normal` means it ships without asking again. If the brief, design, files or commands change later, you are asked again.
- **After that it does not prompt** for edits to the planned files, for the listed commands, or for the final commit, push and draft PR when every gate is open. Your own `ask` and `deny` rules still apply.
- **It stops for you** before the commit when the risk is high, and at any point for a new dependency, data deletion, a file outside the plan, conflicting requirements, a changed or weakened test, or a problem it could not solve in three attempts.
- **It never** merges, force-pushes, commits on `main` or marks the PR ready.
- It needs a clean working tree to start. `dev-flow-gate status` shows the gates at any time, and `dev-flow-gate finish` ends a build you no longer want.
- Opening the PR needs the GitHub CLI, `gh`, signed in. Without it you get the pushed branch, the PR text and a link.

## What the plugin enforces

In every session where the plugin is enabled:

- `git commit` and `git push` always ask first, and a force push is named as one.
- Commands that destroy work or data ask first: a recursive `rm`, `git reset --hard`, `git clean -f`, `git branch -D`, dropping a stash, database resets such as `migrate:fresh`, SQL `DROP`, `TRUNCATE` or `DELETE` without `WHERE`, deleting Docker volumes, and `terraform destroy`. Deleting only `node_modules`, `dist`, `build`, `coverage` or `.next`, or resetting a database with `--env=testing`, does not ask.
- Env files cannot be read, edited or named in a command. `.env.example`, `.env.sample`, `.env.template` and `.env.dist` are allowed.
- Edited files are formatted with the project's own formatter (Pint, Prettier, Biome, Ruff or Black). A file that was not formatted before the edit is left alone, so unrelated lines never change.
- After a context compaction, Claude is pointed back at the task's progress file and the stage it had reached. Nothing is added when no task is active.
- In a Shopify app, Claude loads the `shopify-web-components` rules by itself when it writes or reviews front-end code: which `s-*` tags and attributes exist on each surface (embedded app pages, and admin, checkout, customer account and POS extensions) and how to use them. This is the only skill that is not started by a command. The tag lists were checked against the Shopify docs on 2026-12-30; a newer component has to be added to the skill.

Only while dev-flow is running:

- Eight coding rules, starting with: smallest necessary change, match existing style, keep it simple, leave nothing behind. They are at the top of `skills/dev-flow/SKILL.md`.
- The tester agent can edit test files only.
- Editing a file that is not in the approved plan asks first. Tests and lockfiles are exempt. If the prompt appears after a task is over, delete `.dev-flow/active`.
- `dev-flow-check` scans the change and reports findings by tag: `scope`, `whitespace`, `debug`, `placeholder`, `commented-code`, `suppression`, `skipped-test`, `tests`, `error-handling`, `secret`, `dependency`, `size`, `evidence`, `shopify`. Its result also appears in the commit prompt. It reports; you decide.
- The `shopify` findings appear only in a repository with a `shopify.app*.toml`: an `s-*` tag that is not a known Polaris web component, and the unversioned `polaris.js` script, which serves Polaris 1.
- The `dependency` findings include versions that can change on their own (`latest`, `*`, git) and npm, yarn or pnpm lockfiles that download from a host they did not use before.
- `dev-flow-run` keeps the full output of each lint, type-check and test run and records its exit status against the exact state of the files. The commit prompt then says whether the tests passed on the change you are committing, failed, or ran before the latest edits.
- The commit prompt says so when the commit would go on `main` or `master`.

## Agents

| Agent | Model | Does | Cannot |
|---|---|---|---|
| researcher | Sonnet | Searches code and official docs | Edit anything, or put company code in a web search |
| tester | Sonnet | Writes and runs tests; for a feature, writes the failing tests before the code | Edit anything but test files |
| design-reviewer | Sonnet | Checks a mockup in the browser against the brief and the project's design system | Edit anything |
| reviewer | Opus | Reviews the diff against the brief, `CLAUDE.md` and `.claude/rules/`, rechecks the fixes, and lists what it set aside | Edit anything |
| qa | Sonnet | Uses the running app in a browser | Edit code, or open anything but a local or listed non-production URL |

To change an agent's model, edit the `model:` line in `agents/<name>.md`. A result of `BLOCKED` or `INCOMPLETE` never counts as a pass.

## Limits to know

- Web Vitals (LCP 2.5 s, INP 200 ms, CLS 0.1) are measured locally on one machine. A metric over its limit is fixed when this task caused it; an older problem is shown to you first. A local pass does not prove real users see the same.
- Browser testing covers web pages only. Mobile and desktop changes are listed for you to check by hand.
- The mobile and desktop checklists have not been run on a real project yet. Their open items are marked TODO.
- Test-first needs a test framework in the project. Without one, dev-flow says so in the plan.
- One approval means that a request `build` misread is only seen in the draft PR. Read the assumptions before you approve, and the decisions listed in the PR.
- The gates and prompts recognise commands and edit tools. They keep an honest run on track; they do not contain a script written to get around them.
- The destructive-command prompt recognises common forms. It is a reminder, not a sandbox: a script or an unusual spelling can get past it.
- The plan prompt covers Claude's edit tools. A file changed by a shell command shows up later, as a `scope` finding in `dev-flow-check`.
- The test evidence compares files on disk. If you stage only part of the change, it still describes the whole of it.
- Swift and Kotlin files are not auto-formatted.
- The fifth web flow and the intrackr ticket ID format are still TODO.
- The split of a large request is not shared: `.dev-flow/` is not committed, so it stays on the machine where it was made.
- Task files, review diffs and test logs live in `.dev-flow/`, which dev-flow adds to the project's `.gitignore`.
