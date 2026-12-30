# Web

## Find the commands

The project's `CLAUDE.md` wins. For anything it does not give, detect the stack and use only commands that exist in the project.

| Signal in the project | Stack | Where the commands are |
|---|---|---|
| `artisan` and `composer.json` | Laravel | Tests: `php artisan test`, or `vendor/bin/phpunit` or `vendor/bin/pest` if that is what `composer.json` uses. Lint: `vendor/bin/pint --test` if Pint is installed. Static analysis: `vendor/bin/phpstan analyse` if installed. Run: `php artisan serve`. |
| `vite.config.*` beside Laravel | Laravel + Vite | Front end: the `dev` and `build` scripts in `package.json`. The app needs both the PHP server and the Vite dev server. |
| `package.json` | Node or TypeScript | The `scripts` block: look for `test`, `lint`, `typecheck` or `type-check`, `dev`, `build`. Package manager from the lockfile: `pnpm-lock.yaml` is pnpm, `yarn.lock` is yarn, otherwise npm. |
| `shopify.app.toml` | Shopify app | The `scripts` block in `package.json`; `dev` usually runs `shopify app dev`. UI extensions are in `extensions/*/`, each with a `shopify.extension.toml`. See Shopify app below. |
| `pyproject.toml` or `requirements.txt` | Python | Tests: `pytest` if it is a dependency. Lint: `ruff check` if configured. Types: `mypy` if configured. Run command: from the README or `CLAUDE.md`. |

If a command you need is in none of these places, ask the developer. Do not guess one.

## Shopify app

The front end of a Shopify app is built from Polaris web components. The rules are in [shopify-web-components](../../shopify-web-components/SKILL.md).

- Before stage 3, read that file and the surface file it names for each front-end file in the plan.
- At stage 4, give the reviewer the absolute paths of both, with the diff, as extra rule files.
- An embedded app page renders only inside the Shopify admin, so qa opens it through the development store, as in flow 2 below.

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

## Web Vitals for front-end changes

A change is front-end when it touches anything the browser loads: views or templates, components, CSS, client-side JavaScript or TypeScript, images or fonts. For such a change:

1. In the same qa run as the flows, give the qa agent each page the change affects and ask it to do its screen checks and measure Web Vitals there.
2. Hold each page to these limits, which are the "good" thresholds for Core Web Vitals:

   | Metric | What it measures | Limit |
   |---|---|---|
   | LCP | Time until the main content is shown | 2.5 s |
   | INP | Delay between an interaction and the next screen update | 200 ms |
   | CLS | How much the layout shifts unexpectedly | 0.1 |

3. Measure on a production build when the project has a build and a command to serve it. A dev server makes LCP and INP worse than users see, so if a metric is over on a dev server, measure again on a production build before changing code.
4. If a metric is over its limit, find the cause. When the cause is in code this task changed, fix it under the coding rules and have qa measure again. When the cause was there before this task, fixing it is a scope change: show the developer the numbers and ask.
5. At stage 6, report the numbers for each page, before and after any fix. Say that they are local measurements from one machine, so a pass here does not prove real users see the same.

Usual causes: for LCP, a large unoptimised image, render-blocking scripts or styles, or main content rendered late on the client; for INP, long synchronous work in an event handler or a heavy re-render; for CLS, images or embeds without dimensions, content inserted above what is already shown, or late-loading fonts.

## End-to-end tests

- Look for an existing framework: `playwright.config.*`, `cypress.config.*`, Laravel Dusk (`tests/Browser`), or Pest browser tests.
- When a qa flow has been run more than once, the tester writes it as a permanent test in that framework, following the nearest existing test.
- If the project has no end-to-end framework, propose one to the developer. Adding it is a new dependency, so it needs approval.

## Web points for the plan and the review

- For each new or changed screen, the plan says what the user sees when it is empty, loading, failed and successful. A state that cannot occur is left out, with the reason.
- A changed screen works at 375 px wide.
- Every new route or endpoint checks authorisation on the server and validates its input.
- Forms that change data are protected against cross-site request forgery in the way the framework already does it.
- Nothing secret reaches the browser bundle.
- A migration has a working reverse. Schema changes are high risk.
- Built assets are committed only if the project already commits them.
