# thalia-dev-flow

A Claude Code plugin. It is used inside other projects, so nothing here may assume a stack: the workflow finds each project's commands at run time.

## Stack

Markdown for skills and agents. Node 18+ with no dependencies for the scripts in `hooks/`, `bin/` and `lib/`.

## Commands

| Task | Command |
|---|---|
| Run the tests | `node --test` |
| Validate the plugin | `claude plugin validate .` |
| Try the plugin without installing it | `claude --plugin-dir .` |

There is no formatter or linter in this repository. Match the surrounding code.

## Layout

- `skills/dev-flow/SKILL.md` is the workflow. `checklists.md` and `platforms/*.md` are read only when a task needs them.
- `skills/setup/SKILL.md` drafts a project's `CLAUDE.md` and settings from the files in `templates/`. `skills/research/SKILL.md` answers one question without changing code.
- `agents/*.md` are the four subagents. The `model:` line in each sets its model.
- `hooks/guard.js` confirms commits, pushes, destructive commands and edits outside the approved plan, blocks env files and keeps the tester to test files. `hooks/format.js` runs the host project's formatter. `hooks/context.js` points Claude back at the active task after a compaction, and prints nothing when there is none.
- `bin/dev-flow-check` is the mechanical quality check. `bin/dev-flow-diff` builds the reviewer's diff file. `bin/dev-flow-run` runs a lint or test command and records the result. `lib/` holds what they share with the hooks: path rules, the plan's Files list, shell command parsing, the destructive-command list, the working-tree snapshot and the evidence record.
- `templates/` holds the files each project copies. `docs/dev-flow.md` is the team guide.

## Conventions

- Keep `SKILL.md` under 150 lines, with the coding rules first. After a context compaction only the start of a skill is kept.
- A rule with no exceptions belongs in a hook or in `dev-flow-check`, with a test. A rule that needs judgement belongs in the skill or an agent.
- Every change to `hooks/`, `bin/` or `lib/` comes with a test in `tests/`.
- Agents end their report with a `STATUS:` line. The skill treats anything but `PASS` as not passed.

## Do not

- Do not add `hooks`, `mcpServers` or `permissionMode` to an agent's frontmatter. Claude Code ignores them for plugin agents.
- Do not add a dependency to the scripts. They must run with Node alone.
- Do not write a real-looking secret into a test. Build fake ones by joining strings.
- Do not add always-on instructions. The coding rules apply only while dev-flow is running.

## Commits

`<type>: <summary>`, where the type is `feat`, `fix`, `refactor`, `test`, `docs` or `chore`. Bump `version` in `.claude-plugin/plugin.json` when behaviour changes, or installed copies will not update.
