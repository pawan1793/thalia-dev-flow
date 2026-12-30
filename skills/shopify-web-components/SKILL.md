---
name: shopify-web-components
description: Rules for Shopify app UI built with Polaris web components (s-* tags) - embedded app pages and admin, checkout, customer account and POS UI extensions. Use when writing, changing or reviewing front-end code in a project that has shopify.app.toml or shopify.extension.toml, or code that uses s-page, s-section, s-button or other s-* elements. Given a file or pattern, reviews it against the rules.
argument-hint: "[file-or-pattern to review]"
---

# shopify-web-components

Shopify app UI is built from Polaris web components: custom elements whose tags start with `s-`. Which tags exist, which attributes they take and which values are allowed differ by surface. The rules here hold on every surface; the surface file holds the rest.

## Rules

### Tags and attributes

- NEVER: write a tag, attribute or value from memory. Use only what the surface file lists. For anything it does not list, read the component's docs page first (the URL pattern is in the surface file; add `.md` for plain text).
- NEVER: use a tag from another surface. `s-page`, `s-table`, `s-modal`, `s-select` and `s-checkbox` each exist on some surfaces and not on others.
- NEVER: add `@shopify/polaris` React components (`<Page>`, `<Card>`, `<Button>`) or their prop names to web-component code. If the file already uses Polaris React, say so and ask before converting it.
- MUST: write attribute names as the docs' property tables do, in camelCase: `commandFor`, `inlineSize`, `accessibilityLabel`. Hyphens belong in slot names and values (`slot="primary-action"`, `gap="small-200"`). Some docs examples write `accessibility-label`; do not copy that form, which App Home silently ignores.
- MUST: treat a boolean attribute as true whenever it is present. Leave it out to turn it off.
- MUST: check a `tone`, `variant`, `size`, `type` or `color` value against the surface file. The same component takes different values on different surfaces.

### Styling and layout

- NEVER: style a component with custom CSS, `class`, `className` or `style`. The host owns the look and CSS cannot override it.
- MUST: lay out with `s-stack`, `s-grid` and `s-section`. SHOULD: use `s-box` only for what those cannot do.
- MUST: take spacing from the scale: `none`, `small-500` to `small-100`, `small`, `base`, `large`, `large-100` to `large-500`. No pixel gaps or padding.
- SHOULD: nest stacks when children need different gaps; one stack gives every child the same gap.
- SHOULD: make a value responsive with `s-query-container` and `@container (inline-size > 500px) <wide>, <narrow>`, where the surface supports it. The last value is the fallback and must work at the narrowest width.

### Actions

- MUST: at most one primary action in a page, section, modal or banner.
- MUST: show work in progress with `loading`. NEVER use `disabled` for it.
- MUST: `tone="critical"` only for a destructive action that is hard to undo.
- MUST: label a button with a specific verb in sentence case, without punctuation: "Delete product", not "OK" or "Submit".
- NEVER: put an interactive element inside another one.
- SHOULD: `s-link` to navigate, `s-button` to act, and `s-clickable` only when neither fits.

### Forms

- MUST: `label` on every field. To hide it visually use `labelAccessibilityVisibility="exclusive"` where the surface has it; never drop it.
- MUST: validation messages in `error` and help text in `details`, not in separate text below the field.
- MUST: validate in code. `required` only marks the field, the email and URL fields do not validate, and `maxLength` does not stop a pasted value.
- MUST: choose `value` with a change handler (controlled) or `defaultValue` (uncontrolled) for a field, not both. Changing `defaultValue` after load does nothing.
- MUST: read a value from `event.currentTarget.value`, and from `event.currentTarget.values` (an array) for `s-choice-list`. Values are strings.
- SHOULD: `onInput` for each keystroke, `onChange` for the committed value.
- SHOULD: `s-select` for four or more options, `s-choice-list` for fewer, `s-checkbox` for independent options, `s-switch` for a setting that applies at once.

### Overlays

- MUST: open and close a modal, popover or sheet from a button with `commandFor="<id>"` and `command="--show"`, `--hide` or `--toggle`.
- MUST: attach an `s-tooltip` with `interestFor="<id>"` on its trigger.
- NEVER: open a modal on load, or nest one inside another. A modal opens from a user action.
- SHOULD: say in a destructive modal what will be lost.

### Feedback

- MUST: `s-banner` `tone` from the meaning of the message: `info`, `success`, `warning`, `critical`.
- MUST: `s-badge` for a status the system sets, and `s-chip` for a label a person made.
- SHOULD: an empty, loading and failed state for every list and page that loads data.

### Accessibility

- MUST: `accessibilityLabel` on every icon-only button, and on `s-spinner` where the surface has it.
- NEVER: set a heading level. `s-heading` takes it from the `s-section` it is nested in.
- SHOULD: `accessibilityVisibility="exclusive"` for text only screen readers need, and `hidden` for decoration.
- MUST: fix every accessibility warning a component logs to the browser console.

### JSX

- MUST: event props in camelCase: `onClick`, `onInput`, `onChange`, `onFocus`, `onBlur`. For any other event, read its docs page for the name.
- MUST: in an extension, render with Preact as the surface file shows. React and `react-dom` are not available there.

## Which surface

Find the surface of the file you are changing and read only its file before you write or review.

| Signal | Surface | Read |
|---|---|---|
| A page or route of the app itself, served under `application_url` from `shopify.app.toml`; the document loads `app-bridge.js` | App Home | [surfaces/app-home.md](surfaces/app-home.md) |
| `shopify.extension.toml` with `target = "admin.…"` | Admin extension | [surfaces/admin.md](surfaces/admin.md) |
| `target = "purchase.…"` | Checkout extension | [surfaces/checkout.md](surfaces/checkout.md) |
| `target = "customer-account.…"` | Customer account extension | [surfaces/customer-account.md](surfaces/customer-account.md) |
| `target = "pos.…"` | POS extension | [surfaces/pos.md](surfaces/pos.md) |

The `module` line under each `[[extensions.targeting]]` names the file that target renders. One app often has several surfaces; apply each file's rules only to its own code.

## Review

Files to review: $ARGUMENTS

If the line above names files or a pattern, review them and change nothing:

1. Read each file, find its surface and read that surface file.
2. Check every `s-*` tag, attribute and value against the surface file, then the code against the rules above.
3. Report grouped by file, one finding per line as `path:line - issue`, worst first. Add the fix only when it is not obvious. Write `✓ pass` for a file with no finding. No preamble and no summary.

```
## app/routes/app.settings.tsx
app/routes/app.settings.tsx:14 - Polaris React <Card>; use s-section
app/routes/app.settings.tsx:31 - icon-only s-button without accessibilityLabel
app/routes/app.settings.tsx:40 - s-text-field without label

## extensions/order-note/src/Block.tsx
✓ pass
```

If it names nothing, you are writing code: apply the rules as you go, and before you finish check your own tags, attributes and values against the surface file once more.
