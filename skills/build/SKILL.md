---
name: build
description: Build one request on its own, from spec and design to a draft pull request, with one developer approval before any code and a scripted gate after each stage.
argument-hint: "<request> | resume"
disable-model-invocation: true
---

# build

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

## How a build works

```
spec -> design (if UI) -> plan -> approval -> tests, then code -> review -> ship
 1         D              2                      3                  3.5      4
```

The stages are those of [dev-flow](../dev-flow/SKILL.md). Read that file now and follow it, except where this one differs. The differences:

- **One approval.** The developer approves the brief, design and plan together, once. After that you go on to the draft PR without stopping, unless a rule under "When to stop" applies. Do not ask "shall I continue?" and do not end your turn between stages. This replaces dev-flow's approval at stage 6 and its "never push unless asked".
- **No plan mode.** Do not enter it; the mockup and task file have to be written. A hook denies every edit outside `.dev-flow/` until the build is approved.
- **Gates decide, not you.** `dev-flow-gate status` checks the recorded evidence and lists what keeps each gate closed. A stage is done when its gate is open. Never say a gate has passed without that output, never write the records yourself, and never look for a way around a closed gate: do the work it asks for.
- **The task file is the record.** Its sections and field names are read by the gates, so keep them as `start` wrote them.
- **Plain commands.** Run each command on its own, without `&&`, pipes, redirects or `$(...)`. Only plain commands that the plan names run without a prompt.

## When to stop

Stop and ask the developer when:

- the work needs a new dependency, deletes data, changes a file outside the plan, or meets conflicting requirements;
- the same problem has beaten three attempts, or gate 3.5 is still closed after two review rounds;
- a gate says `needs the developer`;
- the risk is high: do everything up to the commit, then hold the full stage 6 review of dev-flow and wait.

Say what you need, what you tried and what you recommend. For every smaller choice, take the option you would recommend, write it under Decisions with its reason and cost, and carry on.

## Resume

If the request is `resume`, run `dev-flow-gate status`, read the task file named in `.dev-flow/active`, compare it with `git status`, and continue at the first closed gate. An approval still holds if gate 2 is open. With no active task, follow dev-flow's Resume section to offer the next part of a large request, and start that part as a new build.

## 1. Spec

1. Run `dev-flow-gate start <task>`. If it refuses, tell the developer why and stop.
2. Classify the request as dev-flow stage 0 says, and fill in the fields at the top of the task file. When unsure of the risk, choose high. `UI` is `yes` when the change adds or alters something a user sees, otherwise `no (<reason>)`. For a large request the Large section of the checklists applies, and this build is part one only.
3. Research as dev-flow stage 1 says. Then write Brief, Criteria, Edge cases and Out of scope. Each criterion is one line that a test or qa can prove.
4. If answers would change the result, ask all the questions in one batch now. This is the only time to ask, so look for what could be misread. State everything else as an assumption in the brief.

## 2. Design

Only when `UI` is `yes`. Follow [design.md](design.md): write the mockup, start `dev-flow-preview` in the background, and run `thalia-dev-flow:design-reviewer`. Fix what it finds and run it again, two rounds at most.

## 3. Plan and approval

1. Fill in Files, Checks and Branch, and put a test on every criterion: `| test: <test file and name>`, or `| test: qa` when only a browser can show it. Under Checks give the project's own commands for `tests`, and for `lint`, `types` and `run` if it has them. Leave out a check the project does not have and say so in the brief.
2. If `.claude/settings.json` has `ask` rules for `git commit` or `git push`, tell the developer that those will still prompt, and that the hook already guards both.
3. Write a message to the developer with the brief, the criteria with their tests, the mockup's address, the approach, the files, the assumptions, why the risk is normal or high, and the rollback steps if it is high. They decide from this message, so never ask for approval before it is written.
4. Then run `dev-flow-gate approve`. The permission prompt it opens is the approval. If it is refused, ask what to change, change it, and ask for approval again.

Changing the brief, design, files or checks later takes the approval away. Do that only for a reason you can give the developer.

## 4. Tests, then code

1. Create the branch with `git switch -c <branch>`. Run the baseline as dev-flow stage 3 says.
2. For a full feature, run `thalia-dev-flow:tester` in `spec` mode; for a bug, in `reproduce` mode. Then run `dev-flow-run red -- <test command>` before you write any product code. It must fail because the behaviour is missing.
3. Write the smallest code that makes the tests pass, in small steps. If there is a mockup, build what it shows with the project's own components; never paste the mockup in.
4. Read your diff against the coding rules. Then run each check through `dev-flow-run <tests|lint|types> -- <command>`, one after another.

## 5. Review

1. Run `dev-flow-diff`, then the tester in `verify` mode and the reviewer together, as dev-flow stage 4 says. A quick task needs only the reviewer.
2. Deal with the findings as dev-flow stage 4 says, run the checks again, then `dev-flow-diff --fixes` and the reviewer in `recheck` mode.
3. When `UI` is `yes` or a criterion says `test: qa`, start the app and run `thalia-dev-flow:qa` last, with the mockup's address so it can compare the two.
4. Gate 3.5 looks at the files as they are now. Any change after a review, even one line, needs the checks, a `--fixes` diff and the reviewer again, and qa if it applies. So collect fixes and make them together.

## 6. Ship

1. Update the docs, config examples and changelog the change needs before the last review, not after it.
2. Run `dev-flow-gate status`. Fix each `fix or accept` finding, or, if it is right as it stands, copy the whole finding into Accepted findings followed by ` | <reason>`.
3. When every gate is open, stage every changed file by name with `git add`. Commit with `git commit -m "<message>"` in the project's format, using a second `-m` for a body.
4. Write the PR text to `.dev-flow/<task>.pr.md`: what changed and why; each criterion with its test; the check results; for a bug, the root cause and how to verify; then, in full, the assumptions, Decisions, Accepted findings, Noticed, Deferred, and what a person should check by hand.
5. Run `git push -u <remote> <branch>`, then `gh pr create --draft --title "<title>" --body-file .dev-flow/<task>.pr.md`. If `gh` is missing or not signed in, do not install it: give the developer the PR text and the address where the remote opens a new PR for the branch. With no remote, stop after the commit and say so.
6. Never merge, never force-push, and never mark the PR as ready.

## 7. Finish

Stop the servers you started. Run `dev-flow-gate finish`, and for a large request tick the part in the split file. Tell the developer: the PR link, what it does, the test results, the decisions made for them, and what to check by hand. Then offer dev-flow stage 8.
