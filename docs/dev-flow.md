# dev-flow: team guide

Type one request and get a tested, reviewed commit. dev-flow researches the change, plans it with you, writes it, tests it, reviews it and commits it. It stops for your approval twice: before it edits code, and before it commits.

## Install (once per developer)

You need Claude Code, git, Node 18 or later, and Chrome for browser testing.

```
claude plugin marketplace add https://github.com/pawan1793/thalia-dev-flow.git
claude plugin install thalia-dev-flow@thalia
```

## Set up a project (once per project)

1. Copy `templates/CLAUDE.md` to the project root as `CLAUDE.md` and fill in every TODO. If the project already has one, merge the sections in. The commands, the test-login location and the main user journey matter most.
2. Merge `templates/settings.json` into the project's `.claude/settings.json`. It sets the model to `opus` for both planning and coding, asks before commit and push, and blocks env files.
3. Add the project's safe test and lint commands to `permissions.allow` so they run without a prompt. Examples:

| Stack | Lines to add |
|---|---|
| Any | `"Bash(dev-flow-check *)"` |
| Laravel | `"Bash(php artisan test *)"`, `"Bash(vendor/bin/pint --test *)"` |
| Node | `"Bash(npm test *)"`, `"Bash(npm run lint *)"`, `"Bash(npm run typecheck *)"` |
| Python | `"Bash(pytest *)"`, `"Bash(ruff check *)"` |

## Commands

| Type this | To |
|---|---|
| `/thalia-dev-flow:dev-flow <request>` | Start a task. Add the intrackr ticket ID if there is one. |
| `/thalia-dev-flow:dev-flow resume` | Continue the saved task. It always asks again before committing. |
| `/thalia-dev-flow:research <question>` | Research the codebase and official docs, without changing code. |

## What happens

| Stage | What dev-flow does | You |
|---|---|---|
| 0 Classify | Works out platform, type, risk and size | Read the one-line summary |
| 1 Research and brief | Researches in parallel and writes a brief with testable acceptance criteria | |
| 2 Clarify and plan | Asks only what would change the plan, then shows the plan | **Approve the plan** |
| 3 Develop | Codes in small steps, with lint and type checks | |
| 4 Test and review | Tester and reviewer run in parallel; then browser testing if users can see the change, with Web Vitals measured for front-end changes | |
| 5 Definition of done | Collects evidence for each criterion and runs `dev-flow-check` | |
| 6 Developer review | Shows changes, real test results, anything untested, and what to check by hand | **Approve or ask for changes** |
| 7 Commit | Stages files by name, commits, drafts a PR description. Never pushes unless asked | Confirm the commit prompt |
| 8 Learn | Proposes a `CLAUDE.md` rule if a correction is likely to recur | |

A **quick** task (obvious, 1-2 files, normal risk) skips stages 1, 2 and the agents. A **large** task is split, and only the first part is done. A **high-risk** task (auth, payments, personal data, database schema, public APIs, infrastructure) gets extra checks and rollback steps. Any developer may approve one, including its author, after confirming each checklist item at stage 6.

dev-flow stops and asks after 3 failed attempts, a scope change, a new dependency, any data deletion, or conflicting requirements.

## What the plugin enforces

In every session where the plugin is enabled:

- `git commit` and `git push` always ask first.
- Env files cannot be read, edited or named in a command. `.env.example`, `.env.sample`, `.env.template` and `.env.dist` are allowed.
- Edited files are formatted with the project's own formatter (Pint, Prettier, Biome, Ruff or Black). A file that was not formatted before the edit is left alone, so unrelated lines never change.

Only while dev-flow is running:

- Eight coding rules, starting with: smallest necessary change, match existing style, keep it simple, leave nothing behind. They are at the top of `skills/dev-flow/SKILL.md`.
- The tester agent can edit test files only.
- `dev-flow-check` scans the change and reports findings by tag: `scope`, `whitespace`, `debug`, `placeholder`, `commented-code`, `suppression`, `skipped-test`, `tests`, `error-handling`, `secret`, `dependency`, `size`. Its result also appears in the commit prompt. It reports; you decide.

## Agents

| Agent | Model | Does | Cannot |
|---|---|---|---|
| researcher | Sonnet | Searches code and official docs | Edit anything, or put company code in a web search |
| tester | Sonnet | Writes and runs tests | Edit anything but test files |
| reviewer | Opus | Reviews the diff against the brief | Edit anything |
| qa | Sonnet | Uses the running app in a browser | Edit code, or open anything but a local or listed non-production URL |

To change an agent's model, edit the `model:` line in `agents/<name>.md`. A result of `BLOCKED` or `INCOMPLETE` never counts as a pass.

## Limits to know

- Web Vitals (LCP 2.5 s, INP 200 ms, CLS 0.1) are measured locally on one machine. A metric over its limit is fixed when this task caused it; an older problem is shown to you first. A local pass does not prove real users see the same.
- Browser testing covers web pages only. Mobile and desktop changes are listed for you to check by hand.
- The mobile and desktop checklists have not been run on a real project yet. Their open items are marked TODO.
- Swift and Kotlin files are not auto-formatted.
- The fifth web flow and the intrackr ticket ID format are still TODO.
- Task files live in `.dev-flow/`, which dev-flow adds to the project's `.gitignore`.
