# dev-flow checklists

Read only the section the task needs.

## Bug

In stages 1 and 2, look first at what changed recently: `git log` for the files involved, back to when it last worked if that is known. Then trace the likely cause by reading the code. The plan states the reproduction steps and the suspected cause.

After the plan is approved and stage 3 has set up the branch, the progress file and the baseline, work in this order.

1. **Reproduce.** Write down the steps, what happens and what should happen. If you cannot reproduce it, or the cause turns out to differ from the plan, stop and ask the developer; do not guess at a fix.
2. **Failing test first.** Before changing any product code, run `thalia-dev-flow:tester` in `reproduce` mode. On the quick path, write the test yourself. The test must fail because of the bug.
3. **Root cause.** Trace the wrong value back to the place where it first becomes wrong. When the path crosses several components, log what enters and leaves each one, run once to see where it breaks, and remove the logging afterwards. Write each hypothesis in the progress file's Log with the evidence for or against it before you try the next; after three wrong ones, stop and show the developer what you ruled out. State the cause in one sentence in the progress file. Fix the cause, not the symptom: no special case for the failing input, no retry or fallback that hides it.
4. **Same mistake elsewhere.** Search for the same pattern in the codebase. List what you find for the developer. Fixing it is a scope change.
5. **Retest.** The reproducing test passes without having been edited, and the tests around the change still pass.

The acceptance criteria for a bug are: the reproduction steps now give the expected result, and the new test guards against it coming back.

The PR description for a bug says what the user saw, the root cause, how the fix removes it, and how to check that it is gone.

## Test first

For a feature on the full path. It does not apply to a quick task, to a refactor (the existing tests are the guard, and they stay as they are), or to a criterion only a browser can check, which qa covers at stage 4. Bugs follow the Bug section.

The plan names what the tests will call: each function, route or command, with what goes in and what comes out. Without those names the tester has to guess.

After the plan is approved and stage 3 has set up the branch, the progress file and the baseline, work in this order.

1. **Failing tests.** Run `thalia-dev-flow:tester` in `spec` mode, with the brief, the names from the plan and the test command. Its report must show each test failing because the behaviour is missing.
2. **Code.** Write the smallest code that makes those tests pass, and run them as you go.
3. **A test that looks wrong.** Do not edit it, and do not write code to suit it. Send it back to the tester with the reason, and note it under Decisions.
4. **Gaps.** At stage 4 the tester runs in `verify` mode as usual and adds tests for whatever the first set missed.

If the project has no test framework, test-first cannot run. Say so in the plan. Proposing a framework is a new dependency.

## New dependency

A new dependency is always a stop-and-ask. Before you ask, find out the following and put it in the question.

- [ ] The project has nothing that already does this, and it is more than a few lines to write.
- [ ] The package exists in the official registry under this exact name, and its page and source repository match what you mean to install. Names that come from memory can be wrong, and attackers register the wrong ones.
- [ ] It is maintained: the date of the last release, and whether it is deprecated.
- [ ] Whether it runs scripts on install, and why.
- [ ] Its licence, and roughly how many further packages it brings.

After approval, install it with the project's package manager, pinned the way the project pins the others. Run that manager's audit command if it has one, show any finding of high severity or worse, and check that the lockfile changed only for this package.

## Large

A large request is split into parts, and each part goes through the whole flow as its own full task, with its own brief, plan and approvals.

**Splitting.** Each part can be reviewed, committed and shipped without the parts after it, and leaves the app working. Order them so that no part needs a later one, and put the riskiest or least certain part as early as that allows. Aim for two to six; if it takes more, the request is several requests, so ask which comes first. Give each part one outcome that can be checked.

**Recording.** The stage 2 plan shows the whole split, and approving the plan approves the split. At stage 3 write it to `.dev-flow/parts/<request>.md`:

```
# <request>
Request: <as typed>
Goal: <one or two sentences>
Done when:
- <a result that can be checked>

## Parts
- [ ] 1. <part> | needs: none | <outcome>
- [ ] 2. <part> | needs: 1 | <outcome>

## Learned
- <what a finished part showed that a later part must know>
```

At stage 7, tick the part, add its commit hash at the end of the line, and write under Learned anything that changes a later part.

**Continuing.** On `resume`, offer the first unticked part whose needs are all ticked. When the developer agrees, read the split file, then start at stage 0 for that part. Check first that its description still fits the code; if it does not, propose a change to the split and wait for approval. Never start the next part unasked.

**Finishing.** When the last part is ticked, check each "Done when" line against the app or the tests and show the developer the result.

## High risk

A task is high risk when it touches auth, payments, personal data, database schema, public APIs or infrastructure. High risk is never quick.

Any developer may approve a high-risk change, including its author, but only after reviewing every item below in detail. At stage 6, show each item with its evidence and ask for confirmation.

### Every high-risk change

- [ ] The plan names what could go wrong and who or what it would affect.
- [ ] Rollback steps are written and specific to this change (see below).
- [ ] The change can ship separately from unrelated work.
- [ ] Failure cases are tested, not only the happy path.
- [ ] Logs and error messages expose no secrets or personal data.
- [ ] The reviewer's security findings are all resolved or explicitly accepted by the developer.

### By area

Answer the items for each area the change touches.

**Auth**
- [ ] Every new or changed route checks who the user is and what they may do, on the server.
- [ ] A user cannot reach another user's or tenant's data by changing an ID.
- [ ] Sessions, tokens and password resets expire and cannot be reused.
- [ ] Login, reset and token endpoints are rate limited.

**Payments**
- [ ] Amounts are calculated on the server and never trusted from the client.
- [ ] Retries and duplicate webhooks cannot charge or credit twice.
- [ ] Webhook signatures are verified.
- [ ] Tested only in the provider's test mode. No live keys or real cards were used.

**Personal data**
- [ ] Only the data the feature needs is collected, stored and returned.
- [ ] Personal data is absent from logs, URLs, analytics events and error reports.
- [ ] Deletion and export still cover any new field or table.

**Database schema**
- [ ] The migration has a working reverse, and both directions were run locally.
- [ ] No column or table holding data is dropped or rewritten without the developer's explicit approval. Deleting data is always a stop-and-ask.
- [ ] The old code keeps working while the migration runs, or the deploy order is written down.
- [ ] Large tables: the migration will not lock them for long.

**Public APIs**
- [ ] Existing clients keep working: no field removed, renamed or changed in type or meaning.
- [ ] A breaking change is versioned and announced, with the developer's approval.
- [ ] Input is validated and error responses leak no internals.
- [ ] API documentation is updated.

**Infrastructure**
- [ ] The change was tried outside production first.
- [ ] Secrets come from the secret store, never from the repository.
- [ ] Permissions granted are the minimum needed.
- [ ] Cost, scaling and downtime effects are stated.

### Rollback steps

Write these in the plan and repeat them at stage 6:

1. How to tell the change has gone wrong: the symptom or metric to watch.
2. The exact steps to undo it: the commit to revert, the migration to reverse, the flag to turn off, the config to restore.
3. What cannot be undone, such as sent emails, charged payments or deleted data, and how that is handled.
4. Who needs to be told.
