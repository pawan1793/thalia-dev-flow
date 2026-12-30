# App Home

The app's own pages, embedded in the Shopify admin. Checked against the docs on 2026-12-30, Polaris 2.

Docs: `https://shopify.dev/docs/api/app-home/latest/web-components/<category>/<tag without s->`. Add `.md` for plain text. App Bridge components are under `…/app-home/latest/app-bridge-web-components/`.

## Setup

In the document `<head>`, in this order:

```html
<meta name="shopify-api-key" content="%SHOPIFY_API_KEY%" />
<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
<script src="https://cdn.shopify.com/shopifycloud/polaris-2.js"></script>
```

- MUST: load App Bridge before Polaris, and `analytics-ui-1.js` after both when the page uses analytics components.
- MUST: `polaris-2.js`, or a pinned `polaris-2.0.js`. NEVER: the unversioned `polaris.js`; it serves version 1 only.
- React Router template: set the same `polarisUrl` in `<AppProvider>` in `app/routes/app.tsx` and in `shopifyApp({…})` in `app/shopify.server.ts`. Do not wrap the login route in `AppProvider`.
- Types, when the project has them: `@shopify/polaris-types` at `^2.0.0` and `@shopify/app-bridge-types`.
- React 18: `loading={false}` renders `loading="false"`, which is still true. Write `loading={isSaving || undefined}`, and the same for every boolean. React 19 does not need this.
- NEVER: a plain `<a>` for navigation inside the app. Use the framework's `Link`, or `s-link` and `s-button` with `href`.

## Page

Every route renders one `s-page`. Its direct children with a `slot` are moved into the admin's title bar by App Bridge; nested ones are not.

- `s-page`: `heading`, `inlineSize` (`small` | `base` | `large`). Slots: `primary-action` (one `s-button variant="primary"`), `secondary-actions` (buttons or an `s-button-group`), `breadcrumb-actions` (`s-link` only), `accessory` (an `s-badge`), `aside` (only when `inlineSize` is `base`), `supplemental-start`.
- MUST: at most one primary and three secondary actions. NEVER: page actions at the bottom of the page.
- MUST: a heading that names the page. Breadcrumbs only when the page is a step in a flow.
- `s-section`: `heading`, `subheading`, `padding` (`base` | `none`), `accessibilityLabel`. Slots: `primary-action`, `secondary-actions`, `accessory`, `graphic`, `supplemental`. Nesting sets the heading level, h2 to h4.
- Navigation: `<s-app-nav>` with `s-link` children, each with an `href` inside the app. `rel="home"` on one link marks the landing page and hides it from the menu. No nested items.
- `s-app-window`: `id`, `src`. A full-screen window, opened by a button with `commandFor` and `command="--show"`.
- Toasts and other App Bridge calls go through the `shopify` global, for example `shopify.toast.show(…)`.

## Forms and the save bar

There is no `s-form` here. Use a native `<form>`.

- MUST: `data-save-bar` on the `<form>` to get the admin's save bar, with `onSubmit` and `onReset` on the form. Add `data-discard-confirmation` when discarding loses real work.
- MUST: a `name` on every field. Without it the save bar cannot tell the form is dirty and the field is not submitted.
- A button with `type="submit"` submits the nearest form; `type="reset"` resets it.
- For a form driven by React state, use `<ui-save-bar id="…">` with plain `<button variant="primary">` and `<button>` children, shown and hidden with `shopify.saveBar.show(id)` and `shopify.saveBar.hide(id)`.
- NEVER: both `data-save-bar` and `shopify.saveBar` calls on one page.
- Inside an `s-app-window`, put `data-save-bar` on a form inside the window. A `ui-save-bar` on the parent page shows behind it.

## Tags

- **Actions** (`actions/`): `s-button`, `s-button-group`, `s-clickable`, `s-clickable-chip`, `s-link`, `s-menu`
- **Feedback** (`feedback-and-status-indicators/`): `s-badge`, `s-banner`, `s-empty-state`, `s-progress`, `s-spinner`
- **Forms** (`forms/`): `s-checkbox`, `s-choice-list` with `s-choice`, `s-color-field`, `s-color-picker`, `s-date-field`, `s-date-picker`, `s-drop-zone`, `s-email-field`, `s-money-field`, `s-number-field`, `s-password-field`, `s-search-field`, `s-select` with `s-option` and `s-option-group`, `s-switch`, `s-text-area`, `s-text-field`, `s-url-field`
- **Layout** (`layout-and-structure/`): `s-box`, `s-divider`, `s-grid` with `s-grid-item`, `s-ordered-list` and `s-unordered-list` with `s-list-item`, `s-page`, `s-query-container`, `s-section`, `s-stack`, `s-table` with `s-table-header-row`, `s-table-header`, `s-table-body`, `s-table-row`, `s-table-cell`
- **Media** (`media-and-visuals/`): `s-avatar`, `s-icon`, `s-image`, `s-thumbnail`
- **Overlays** (`overlays/`): `s-modal`, `s-popover`
- **Typography** (`typography-and-content/`): `s-chip`, `s-heading`, `s-number`, `s-paragraph`, `s-text`, `s-tooltip`
- **Analytics** (`analytics/`, a separate library): `s-metric-card` with `s-metric-card-summary`, `s-metric-definition` and `s-trend-indicator`; `s-metrics-bar` with `s-metrics-bar-date-picker` and `s-metrics-bar-date-option`; `s-shopifyql-metric-card`; `s-shopifyql-date-picker` with `s-shopifyql-date-picker-quick-pick` and `s-shopifyql-date-picker-comparison-option`
- **App Bridge**: `s-app-nav`, `s-app-window`, and `ui-save-bar`

There is no range or slider; use `s-number-field` with `min` and `max`.

## Attributes of the common components

Layout attributes shared by `s-stack`, `s-grid`, `s-box` and `s-clickable`: `padding`, `paddingBlock`, `paddingInline` and their `Start` and `End` forms; `background` (`transparent` | `subdued` | `base` | `strong`); `border`, `borderColor`, `borderRadius`, `borderStyle`, `borderWidth`; `blockSize`, `inlineSize` and their `min` and `max` forms; `overflow` (`visible` | `hidden`); `display` (`auto` | `none`); `accessibilityLabel`, `accessibilityRole`, `accessibilityVisibility` (`visible` | `hidden` | `exclusive`).

| Tag | Attributes |
|---|---|
| `s-stack` | `direction` (`block` default, `inline`), `gap`, `rowGap`, `columnGap`, `alignItems`, `alignContent`, `justifyContent`. `gap` takes one keyword or a block and inline pair. |
| `s-grid` | As stack, plus `gridTemplateColumns`, `gridTemplateRows`, `justifyItems`, `placeItems`, `placeContent`. `s-grid-item`: `gridColumn`, `gridRow` (`span N` or `auto`). |
| `s-button` | `variant` (`auto` | `primary` | `secondary` | `tertiary`), `tone` (`auto` | `neutral` | `critical`), `type` (`button` | `submit` | `reset`), `icon`, `loading`, `disabled`, `href`, `target`, `download`, `inlineSize` (`auto` | `fill` | `fit-content`), `command` (`--auto` | `--show` | `--hide` | `--toggle`), `commandFor`, `interestFor`, `accessibilityLabel`. Events: `click`, `focus`, `blur`. |
| `s-button-group` | `gap` (`base` | `none`), `accessibilityLabel`. Each child button needs `slot="primary-action"` or `slot="secondary-actions"`. |
| `s-link` | `href`, `target`, `download`, `tone` (`auto` | `neutral` | `critical`), `command`, `commandFor`, `interestFor`, `lang`, `accessibilityLabel`. `target="_blank"` only for external URLs. |
| `s-menu` | `accessibilityLabel`. Children: `s-button` items and `s-section` groups only. Opened by `commandFor` on a button. |
| `s-text-field` | `label`, `name`, `value`, `defaultValue`, `details`, `error`, `placeholder`, `required`, `disabled`, `readOnly`, `minLength`, `maxLength`, `prefix`, `suffix`, `icon`, `autocomplete`, `labelAccessibilityVisibility` (`visible` | `exclusive`). Slot: `accessory`. Events: `input`, `change`, `focus`, `blur`. The other text-like fields take the same set; `s-number-field` adds `min`, `max`, `step`, `inputMode`; `s-text-area` adds `rows`; `s-money-field` adds `currencyCode`. |
| `s-select` | `label`, `name`, `value`, `details`, `error`, `placeholder`, `required`, `disabled`, `icon`. `s-option`: `value`, `selected`, `defaultSelected`, `disabled`. `s-option-group`: `label`, `disabled`. Single choice, no search. |
| `s-choice-list` | `label`, `name`, `values`, `multiple`, `details`, `error`, `disabled`. `s-choice`: `value`, `selected`, `defaultSelected`, `disabled`. |
| `s-checkbox`, `s-switch` | `label`, `name`, `value`, `checked`, `defaultChecked`, `details`, `error`, `required`, `disabled`, `accessibilityLabel`. Checkbox adds `indeterminate`. |
| `s-banner` | `heading`, `tone` (`auto` | `info` | `success` | `warning` | `critical`), `dismissible`, `hidden`. Slot: `secondary-actions`, up to two buttons. Events: `dismiss`, `afterhide`. Dismissal is not remembered across loads. |
| `s-badge` | `tone` (`auto` | `neutral` | `info` | `success` | `caution` | `warning` | `critical`), `color` (`base` | `strong`), `size` (`base` | `large` | `large-100`), `icon`. One or two words. |
| `s-modal` | `heading`, `size` (`small-100` | `small` | `base` | `large` | `large-100`), `padding` (`base` | `none`), `accessibilityLabel`. Slots: `primary-action`, `secondary-actions`. Methods: `showOverlay()`, `hideOverlay()`, `toggleOverlay()`. Events: `show`, `hide`, `aftershow`, `afterhide`. |
| `s-popover` | Size attributes only. Opened by `commandFor` on a button. |
| `s-table` | `paginate`, `hasNextPage`, `hasPreviousPage`, `loading`, `variant` (`auto` | `list`). Slot: `filters`. Events: `nextpage`, `previouspage`. `s-table-header`: `format` (`base` | `numeric` | `currency`), `listSlot`. `s-table-row`: `clickDelegate`. No sorting or sticky header; paginate past about 50 rows. |
| `s-empty-state` | `heading`. Slots: `graphic`, `subheading`, `primary-action`, `secondary-actions`. |
| `s-heading` | `fontSize`, `lineClamp`, `accessibilityRole`, `accessibilityVisibility`. |
| `s-text`, `s-paragraph` | `color` (`base` | `subdued`), `tone` (`auto` | `neutral` | `info` | `success` | `caution` | `warning` | `critical`), `fontSize`, `fontWeight`, `dir`, `accessibilityVisibility`. Text adds `type` (`generic` | `strong` | `address` | `redundant`); paragraph adds `lineClamp`. Use `s-number` for figures. |
| `s-icon` | `type` (an icon name), `tone`, `color` (`base` | `subdued`), `size` (`small` | `base`). |
| `s-image` | `src`, `alt`, `aspectRatio`, `objectFit` (`contain` | `cover`), `inlineSize` (`auto` | `fill`), `loading` (`eager` | `lazy`), `sizes`, `srcSet`. |
| `s-spinner` | `accessibilityLabel`, `size` (`base` | `large` | `large-100`). |
