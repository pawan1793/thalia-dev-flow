# Web

## Find the commands

The project's `CLAUDE.md` wins. For anything it does not give, detect the stack and use only commands that exist in the project.

| Signal in the project | Stack | Where the commands are |
|---|---|---|
| `artisan` and `composer.json` | Laravel | Tests: `php artisan test`, or `vendor/bin/phpunit` or `vendor/bin/pest` if that is what `composer.json` uses. Lint: `vendor/bin/pint --test` if Pint is installed. Static analysis: `vendor/bin/phpstan analyse` if installed. Run: `php artisan serve`. |
| `vite.config.*` beside Laravel | Laravel + Vite | Front end: the `dev` and `build` scripts in `package.json`. The app needs both the PHP server and the Vite dev server. |
| `package.json` | Node or TypeScript | The `scripts` block: look for `test`, `lint`, `typecheck` or `type-check`, `dev`, `build`. Package manager from the lockfile: `pnpm-lock.yaml` is pnpm, `yarn.lock` is yarn, otherwise npm. |
| `pyproject.toml` or `requirements.txt` | Python | Tests: `pytest` if it is a dependency. Lint: `ruff check` if configured. Types: `mypy` if configured. Run command: from the README or `CLAUDE.md`. |

If a command you need is in none of these places, ask the developer. Do not guess one.

## Run the app for qa

1. Start the app in the background with the project's run command and wait until its local URL responds.
2. Use the local environment only. Never point the app or the browser at production, and never use production credentials. In Laravel, `php artisan env` prints the environment name without reading secrets.
3. Pass the local URL to the qa agent.
4. When qa is done, stop only the processes you started.

If the app cannot start, for example because local configuration or a database is missing, do not work around it. Report qa as not run and list it under "untested" at stage 6.

## Test logins

The project's `CLAUDE.md` says where the test logins are. Give the qa agent that location. Never take credentials from an env file. If no test login is documented, ask the developer.

## Flows to exercise

These are the flows the team tests by hand most. Run the ones the change can affect, plus any flow named in the acceptance criteria.

1. **Sign-up, login and password reset**, including logout.
2. **App install and OAuth connect**, such as connecting a Shopify or WooCommerce store. Use a development store or sandbox account.
3. **Billing and checkout:** choosing a plan, paying, upgrading, cancelling. Test mode and test cards only.
4. **The app's main user journey.** Each project describes its steps in its `CLAUDE.md`.
5. TODO: the team has not yet named a fifth flow.

## End-to-end tests

- Look for an existing framework: `playwright.config.*`, `cypress.config.*`, Laravel Dusk (`tests/Browser`), or Pest browser tests.
- When a qa flow has been run more than once, the tester writes it as a permanent test in that framework, following the nearest existing test.
- If the project has no end-to-end framework, propose one to the developer. Adding it is a new dependency, so it needs approval.

## Web points for the plan and the review

- Every new route or endpoint checks authorisation on the server and validates its input.
- Forms that change data are protected against cross-site request forgery in the way the framework already does it.
- Nothing secret reaches the browser bundle.
- A migration has a working reverse. Schema changes are high risk.
- Built assets are committed only if the project already commits them.
