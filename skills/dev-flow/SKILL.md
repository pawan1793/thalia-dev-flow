---
name: dev-flow
description: Take one development request through research, plan, code, test, review and commit, with developer approval before code changes and before commit.
argument-hint: "<request> | resume"
disable-model-invocation: true
---

# dev-flow

Request: $ARGUMENTS

## Coding rules

These apply to every line written in this flow, by you or by an agent.

1. Make the smallest necessary change; do not touch, refactor, rename, reorganize, or reformat unrelated code.
2. Match existing style and patterns.
3. Prefer simple solutions; avoid unnecessary abstractions.
4. Leave no redundant comments, dead code, placeholders, debug code, or unused imports/variables.
5. Read the code you are changing and its nearest tests first; reuse an existing helper before writing a new one.
6. Write logic that is correct for all valid inputs; never hard-code a value to satisfy a test.
7. Handle only errors that can happen, at system boundaries; never swallow an error or add a silent fallback.
8. Use only dependencies already in the project's manifest; a new one is a stop-and-ask.

## Hard rules

- No code edits before the plan is approved at stage 2; only the quick path, which has no plan, goes straight to stage 3. No commit before explicit approval at stage 6; plan approval does not count. Never push unless asked.
- Never weaken, skip or delete a test to make it pass. If a test looks wrong, stop and explain.
- Never invent requirements. What you do not know becomes a question or a stated assumption.
- Questions, approvals, developer review and commit stay in this chat. Agents cannot ask the developer anything.
- An agent report is a pass only if it ends with `STATUS: PASS`. `FAIL`, `BLOCKED`, `INCOMPLETE` or a missing status line is not a pass, and you say so plainly.
- For lint, type checks, tests and running the app, use only commands that exist in the project: its `CLAUDE.md` first, then its manifest scripts, using the platform file's detection table. Tell the developer which ones you will use.
- Env files are off limits. When the change needs a new setting, update the example env file and tell the developer which value to set.
- Stop and ask the developer after 3 failed attempts at the same problem, a scope change (including a file outside the plan), a new dependency, any data deletion, or conflicting requirements.

## Resume

If the request is `resume`: read `.dev-flow/active` to find the progress file. If it is missing, list `.dev-flow/*.md` and ask which task; if there are none, say there is nothing to resume. Read the file, compare its log with `git status`, and continue from the first unchecked stage. Earlier commit approval never carries over: go through stage 6 again before any commit.

## Stage 0: Classify

The flow needs git. If the project is not a git repository, say so and stop.

Work these out, then state them in one line.

- **Platform:** web, mobile or desktop, from the project's files. Read only the matching file: [web](platforms/web.md), [mobile](platforms/mobile.md), [desktop](platforms/desktop.md).
- **Type:** feature, bug or refactor. For a bug, read the Bug section of [checklists.md](checklists.md) now.
- **Risk:** high if the change touches auth, payments, personal data, database schema, public APIs or infrastructure. For high risk, read the High risk section of [checklists.md](checklists.md) now.
- **Size:** quick (obvious, 1-2 files, normal risk), full (the default, and whenever unsure), or large (propose a split, then do only the first part as full).

**Quick path:** skip stages 1 and 2 and all agents. Do stage 3, run lint and the relevant tests, run `dev-flow-check`, then go to stage 6. If the task grows past 2 files or stops being obvious, stop and restart it as full.

## Stage 1: Research and brief

Enter plan mode if you are not in it. If you cannot, make no edits until stage 2 is approved.

1. Check `docs/research/` for notes that already answer part of the request.
2. Run `thalia-dev-flow:researcher` agents in parallel, one question each: where the change belongs and which existing helpers, patterns and tests it should reuse; and, only if the change depends on an external API or library, what its official documentation says.
3. Write the brief: goal, context, acceptance criteria (each one testable), what not to do, out of scope, assumptions, and the intrackr ticket ID if the request gives one.

## Stage 2: Clarify and plan

Ask, in one batch, only the questions whose answers would change the plan. Then present the plan: the brief, the exact files to change, the approach, the test for each acceptance criterion, rollback steps if high risk, and stages 3-8 as a checklist. Wait for approval.

## Stage 3: Develop

1. Make sure `.dev-flow/` is in the project's `.gitignore`. If it is missing, add it, say so, and include `.gitignore` in the Files list.
2. Write the progress file `.dev-flow/<task>.md` in the format below, and write its path into `.dev-flow/active`.
3. Work in small steps. After each step run lint and type checks and update the progress file.
4. Before stage 4, read your whole diff against the coding rules and fix whatever breaks them.

```
# <task>
Request: <as typed>
Type: <feature|bug|refactor>
Risk: <normal|high>
Size: <quick|full>
Ticket: <intrackr ID or none>
Base: <output of git rev-parse HEAD at the start>

## Brief
## Files
- <one path per line: every file the plan allows to change>
## Stages
- [ ] 3 Develop
- [ ] 4 Test and review
- [ ] 5 Definition of done
- [ ] 6 Developer review
- [ ] 7 Commit
- [ ] 8 Learn
## Log
```

## Stage 4: Test and review

1. Save `git diff <Base>` to `.dev-flow/<task>.diff` and list the new untracked files.
2. In one message, run both agents:
   - `thalia-dev-flow:tester` in `verify` mode, with the brief, the changed files and the test command.
   - `thalia-dev-flow:reviewer`, with the brief, the diff path and the new-file list. Do not give it your reasoning or conclusions.
3. Fix the confirmed findings under the coding rules, rerun the tests, refresh the diff, and run the reviewer once more on the final diff, which now includes the new tests.
4. If users can see or trigger the change, start the app as the platform file says and run `thalia-dev-flow:qa` with the local URL, the flows to exercise, the acceptance criteria and where the test logins are documented. For a front-end change on web, also have qa measure Web Vitals as the web platform file says, and fix any metric over its limit.
5. When you have run the same qa flow more than once, have the tester turn it into a permanent end-to-end test if the project has an end-to-end framework. If it has none, propose one; that is a new dependency.

## Stage 5: Definition of done

All of these must hold, with evidence:

- Each acceptance criterion maps to a passing test or a qa observation.
- Lint, type check and tests pass. Quote each command and its real output.
- `dev-flow-check` has run. Show its output unedited, and fix each finding or explain why it stands.
- Docs, config examples and migrations are updated where the change needs them.
- For high risk: every checklist item is answered and the rollback steps are written.

## Stage 6: Developer review

Show: what changed, file by file; the real test results; the `dev-flow-check` output; anything untested and why; deviations from the plan; and a short list of what a person should check by hand. For high risk, also show each checklist item with its evidence and the rollback steps, and ask the developer to confirm each one was reviewed.

Then stop and wait. If changes are requested, make them, repeat stages 4 and 5 for what changed, and return here. If the developer drops the task, delete `.dev-flow/active`.

## Stage 7: Commit

Only after explicit approval at stage 6.

1. `git add` the files by name, as its own command.
2. `git commit` as a separate command. Use the project's commit format from its `CLAUDE.md`; otherwise `<TICKET-ID> <type>: <summary>`, without the ID when there is no ticket.
3. Draft a PR description in the chat. Do not push unless asked.
4. Delete `.dev-flow/active`.

## Stage 8: Learn

- If the developer corrected something that is likely to recur, propose one short rule for the project's `CLAUDE.md`. Add it only if approved.
- Offer to save research worth keeping to `docs/research/<topic>.md`.
