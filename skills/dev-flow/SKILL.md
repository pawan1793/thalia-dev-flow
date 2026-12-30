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
- Stop and ask the developer after 3 failed attempts at the same problem, a scope change (including a file outside the plan), a new dependency (read that section of [checklists.md](checklists.md) before asking), any data deletion, or conflicting requirements.

## Resume

If the request is `resume`: read `.dev-flow/active` to find the progress file. If it is missing, look for an unticked part in `.dev-flow/parts/*.md` and for unfinished tasks in `.dev-flow/*.md`, and ask which to continue; if there are none, say there is nothing to resume. For a part, follow the Large section of [checklists.md](checklists.md). For a task, read the file, compare its log with `git status`, and continue from the first unchecked stage. Earlier commit approval never carries over: go through stage 6 again before any commit.

## Stage 0: Classify

The flow needs git. If the project is not a git repository, say so and stop.

Work these out, then state them in one line.

- **Platform:** web, mobile or desktop, from the project's files. Read only the matching file: [web](platforms/web.md), [mobile](platforms/mobile.md), [desktop](platforms/desktop.md).
- **Type:** feature, bug or refactor. For a bug, read the Bug section of [checklists.md](checklists.md) now; for a feature on the full path, read its Test first section.
- **Risk:** high if the change touches auth, payments, personal data, database schema, public APIs or infrastructure. For high risk, read the High risk section of [checklists.md](checklists.md) now.
- **Size:** quick (obvious, 1-2 files, normal risk), full (the default, and whenever unsure), or large (more than one change could ship on its own, or it would pass 15 files). For large, read the Large section of [checklists.md](checklists.md) now: propose a split, then do only the first part as full.

**Quick path:** skip stages 1 and 2 and all agents. Do stage 3, run lint and the relevant tests through `dev-flow-run`, run `dev-flow-check`, then go to stage 6. If the task grows past 2 files or stops being obvious, stop and restart it as full.

## Stage 1: Research and brief

Enter plan mode if you are not in it. If you cannot, make no edits until stage 2 is approved.

1. Check `docs/research/` for notes that already answer part of the request.
2. Run `thalia-dev-flow:researcher` agents in parallel, one question each: where the change belongs and which existing helpers, patterns and tests it should reuse; and, only if the change depends on an external API or library, what its official documentation says.
3. Write the brief: goal, context, acceptance criteria (each one testable), edge cases (up to five inputs or conditions the request does not mention but a user will hit; each becomes a criterion or goes under out of scope), what not to do, out of scope, assumptions, and the intrackr ticket ID if the request gives one.

## Stage 2: Clarify and plan

Ask, in one batch, only the questions whose answers would change the plan. When more than one approach is sensible, show two or three with what each trades off and which you recommend, and let the developer pick. Then present the plan: the brief, the branch, the exact files to change, the approach, the test for each acceptance criterion with the functions, routes or commands it calls, rollback steps if high risk, and stages 3-8 as a checklist; for a large request, also the whole split. Before presenting it, check that every criterion has a file and a test and that no step is a placeholder such as "handle errors". Wait for approval.

## Stage 3: Develop

1. If the branch is `main` or `master` and the project's `CLAUDE.md` does not say to commit there, create a branch: the one the plan named, or `<type>/<task>` on the quick path.
2. Make sure `.dev-flow/` is in the project's `.gitignore`. If it is missing, add it, say so, and include `.gitignore` in the Files list.
3. Write the progress file `.dev-flow/<task>.md` in the format below, and write its path into `.dev-flow/active`. For a large request, write the split file too.
4. On the full path, before the first edit, run `dev-flow-run baseline -- <test command>`, narrowed to the area of the change if the whole suite takes minutes. Tests that already fail are not this task's: log them, and fixing them is a scope change.
5. For a bug or a full-path feature, follow its section of [checklists.md](checklists.md) from here.
6. Work in small steps. After each step run lint and type checks and update the progress file. Write each decision the plan did not cover under Decisions when you make it, and anything unrelated that needs fixing under Noticed, not fixed.
7. Before stage 4, read your whole diff against the coding rules and fix whatever breaks them.

```
# <task>
Request: <as typed>
Type: <feature|bug|refactor>
Risk: <normal|high>
Size: <quick|full>
Ticket: <intrackr ID or none>
Part: <number and path of the split file, or none>
Base: <output of git rev-parse HEAD at the start>
Branch: <the branch the work is on>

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
## Decisions
- <what you decided> | <why> | <what it costs if wrong>
## Noticed, not fixed
## Deferred
## Log
```

## Stage 4: Test and review

1. Run `dev-flow-diff`. It writes the whole change since Base, new files included, to `.dev-flow/<task>.diff`.
2. In one message, run both agents:
   - `thalia-dev-flow:tester` in `verify` mode, with the brief, the changed files and the test command.
   - `thalia-dev-flow:reviewer`, with the brief and the diff path. Do not give it your reasoning or conclusions.
3. Check each finding against the code before you act on it. Fix the important ones, and any minor one that breaks a coding rule or a project rule; write the other minor ones under Deferred. If a finding is wrong, do not change the code for it: write the evidence under Decisions and pass it to the recheck as disputed. If the reviewer keeps it, show the developer both sides and let them decide. Rerun the tests. Then run `dev-flow-diff --fixes` and the reviewer in `recheck` mode, with its earlier findings and the path of `.dev-flow/<task>.fixes.diff`, which also holds the tester's new tests. If nothing changed since the first diff, skip the recheck, unless an important finding is disputed: then give the reviewer the first diff again. Repeat while an important finding is open; after two rounds, stop and ask the developer.
4. If users can see or trigger the change, start the app as the platform file says and run `thalia-dev-flow:qa` with the local URL, the flows to exercise, the acceptance criteria and where the test logins are documented. For a front-end change on web, also have qa do its screen checks and measure Web Vitals as the web platform file says, and fix what fails.
5. When you have run the same qa flow more than once, have the tester turn it into a permanent end-to-end test if the project has an end-to-end framework. If it has none, propose one; that is a new dependency.

## Stage 5: Definition of done

All of these must hold, with evidence:

- Each acceptance criterion maps to a passing test or a qa observation.
- Lint, type check and tests pass. Run each yourself through `dev-flow-run <lint|types|tests> -- <command>`, also when the tester reported a pass, and quote its output.
- `dev-flow-check` has run. Show its output unedited, and fix each finding or explain why it stands.
- Docs, config examples and migrations are updated where the change needs them.
- For high risk: every checklist item is answered and the rollback steps are written.

## Stage 6: Developer review

Show: what changed, file by file; the real test results, and any test that already failed in the baseline; the `dev-flow-check` output; anything untested and why; deviations from the plan; the Decisions, Noticed and Deferred lists in full; and a short list of what a person should check by hand. For high risk, also show each checklist item with its evidence and the rollback steps, and ask the developer to confirm each one was reviewed.

Then stop and wait. If changes are requested, restate each one, check it against the code, and ask about any that is unclear or conflicts with the brief before you start. Then make them, repeat stages 4 and 5 for what changed, and return here. If the developer drops the task, delete `.dev-flow/active`.

## Stage 7: Commit

Only after explicit approval at stage 6.

1. `git add` the files by name, as its own command.
2. `git commit` as a separate command. Use the project's commit format from its `CLAUDE.md`; otherwise `<TICKET-ID> <type>: <summary>`, without the ID when there is no ticket.
3. Draft a PR description in the chat, then ask whether to keep the branch as it is or to push it and open a PR. Do not push unless the developer says so, and never merge.
4. Delete `.dev-flow/active`. If the task is a part of a large request, tick it in the split file with the commit hash and name the next part.

## Stage 8: Learn

- If the developer corrected something that is likely to recur, propose one short rule for the project's `CLAUDE.md`. Add it only if approved.
- Offer to save research worth keeping to `docs/research/<topic>.md`.
