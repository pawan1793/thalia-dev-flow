# POS extensions

Tiles, modals and blocks an app adds to Shopify POS. Checked against the docs on 2026-12-30, API version 2026-10. Web components need POS 10.19 or later.

Docs: `https://shopify.dev/docs/api/pos-ui-extensions/latest/web-components/<category>/<tag without s->`. Add `.md` for plain text.

This is the smallest set. Most attributes from the admin do not exist here, so check every one against this file.

## Setup

```toml
api_version = "2026-10"

[[extensions]]
type = "ui_extension"
name = "My POS extension"
handle = "my-pos-extension"
description = "What the extension does"

  [[extensions.targeting]]
  target = "pos.home.tile.render"
  module = "./src/Tile.tsx"

  [[extensions.targeting]]
  target = "pos.home.modal.render"
  module = "./src/Modal.tsx"
```

```tsx
import {render} from 'preact';

export default async () => {
  render(<Extension />, document.body);
};

function Extension() {
  return <s-tile heading="My app" subheading="Hello world" onClick={() => shopify.action.presentModal()} />;
}
```

- MUST: Preact, a default export, and `render(…, document.body)`.
- MUST: keep the compiled bundle under 64 KB. `description` is required.
- The `shopify` global: `shopify.action.presentModal()`, `shopify.toast.show()`, `shopify.storage`, and the data of the target, such as `shopify.product.id` or `shopify.customer.id`. Read the target's API page for the rest.
- Offline: `runs_offline = true` under `[extensions.supported_features]` (POS 11.0 or later). Anything that needs the network then fails, so handle that case.
- NEVER: a credential in the code. NEVER: sizes in percent; they misbehave on mobile.

## Root component

| Target | Root | Notes |
|---|---|---|
| `pos.*.tile.render` | `s-tile` | The only element allowed, and one per extension. `heading`, `subheading`, `itemCount`, `tone` (`auto` | `neutral` | `accent`), `disabled`. Event: `click`, which usually calls `shopify.action.presentModal()`. |
| `pos.*.action.menu-item.render` | `s-button` | The only element allowed, and one per extension. |
| `pos.*.modal.render`, `pos.*.action.render` | `s-page` | `heading`, `subheading`. Slots: `aside`, `secondary-actions` (one button). Put the content in an `s-scroll-box`. |
| `pos.*.block.render` | `s-pos-block` | `heading`. Slot: `secondary-actions`. |

Screens inside a modal: each screen is an `s-page`, and the global `navigation` object moves between them with `navigation.navigate("ScreenTwo", {state})` and `navigation.back()`. Each screen runs in its own sandbox, so pass data through `state`, not through module variables. `window.close()` closes the modal.

## Tags

- **Actions** (`actions/`): `s-button`, `s-clickable`, `s-link`, `s-tile`
- **Feedback** (`feedback-and-status-indicators/`): `s-badge`, `s-banner`, `s-modal`, `s-spinner`
- **Forms** (`forms/`): `s-choice-list` with `s-choice`, `s-date-field`, `s-date-picker`, `s-date-spinner`, `s-email-field`, `s-number-field`, `s-search-field`, `s-switch`, `s-text-area`, `s-text-field`, `s-time-field`, `s-time-picker`
- **Layout** (`layout-and-structure/`): `s-box`, `s-divider`, `s-empty-state`, `s-heading`, `s-page`, `s-pos-block`, `s-pos-list` with `s-pos-list-item`, `s-scroll-box`, `s-section`, `s-stack`, `s-tabs` with `s-tab-list`, `s-tab` and `s-tab-panel`, `s-text`
- **Media** (`media-and-visuals/`): `s-embed`, `s-icon`, `s-image`

Not here: `s-select` and `s-checkbox` (use `s-choice-list`, with `multiple` for checkboxes), `s-grid`, `s-table`, `s-form`, `s-popover`, `s-tooltip`, `s-paragraph`, `s-password-field`.

## Attributes

Every component also takes `id`.

| Tag | Attributes |
|---|---|
| `s-button` | `variant` (`auto` | `primary` | `secondary`), `tone` (`auto` | `neutral` | `caution` | `warning` | `critical`), `loading`, `disabled`, `command` (`--auto` | `--show` | `--hide` | `--toggle`), `commandFor`. Event: `click`. Text content only. No `href`, `icon`, `type` or `accessibilityLabel`. |
| `s-clickable` | `disabled`. Event: `click`. |
| `s-link` | `command` (adds `--copy`), `commandFor`, `accessibilityLabel`. Event: `click`. No `href`. |
| `s-badge` | `tone` (`auto` | `neutral` | `info` | `success` | `caution` | `warning` | `critical`). Text only. |
| `s-banner` | `heading`, `tone` (`auto` | `info` | `success` | `warning` | `critical`), `hidden`. Slot: `primary-action`. |
| `s-modal` | `heading`. Slots: `primary-action`, `secondary-actions`. Events: `show`, `hide`. One at a time. |
| `s-spinner` | `accessibilityLabel`. |
| `s-text-field`, `s-email-field`, `s-text-area` | `label`, `value`, `details`, `error`, `placeholder`, `required`, `disabled`, `maxLength`. Text field has an `accessory` slot; text area adds `rows`. No `name` or `defaultValue`: these are controlled. |
| `s-number-field` | As text field without `maxLength`, plus `min`, `max`, `inputMode` (`decimal` | `numeric`), `controls` (`auto` | `stepper` | `none`). In stepper mode it is whole numbers only and ignores `label`, `details`, `error`, `placeholder` and `required`. |
| `s-search-field` | `value`, `placeholder`, `disabled`. |
| `s-date-field`, `s-time-field` | `label`, `value`, `details`, `error`, `required`, `disabled`. Dates are `YYYY-MM-DD`, times `HH:mm:ss`. |
| `s-date-picker`, `s-date-spinner`, `s-time-picker` | `value`. |
| `s-choice-list` | `values`, `multiple`. `s-choice`: `value`, `selected`, `disabled`. Events: `change`, `input`. |
| `s-switch` | `label`, `checked`, `defaultChecked`, `value`, `details`, `error`, `disabled`, `accessibilityLabel`, `labelAccessibilityVisibility`. |
| `s-stack` | `direction` (`block` default, `inline`), `gap`, `rowGap`, `columnGap`, `alignItems`, `alignContent`, `justifyContent`, padding and size attributes. No background or border. |
| `s-box`, `s-scroll-box` | Padding and size attributes only. A scroll box scrolls vertically. |
| `s-section` | `heading`. Slot: `secondary-actions` (one button). |
| `s-divider` | `direction` (`inline` default, `block`). |
| `s-empty-state` | `heading`, `subheading`. Slots: `graphic` (an `s-icon`), `primary-action`, `secondary-actions`. |
| `s-tabs` | `value`, `defaultValue`, `disabled`. Event: `change`. `s-tab`: `controls`, `disabled`. `s-tab-panel`: `id`. |
| `s-pos-list` | `rows`, `itemTemplates`, `loadingMore`. Slot: `header`. Events: `loadmore`, `rowclick`. Needs POS 11.17.0 or later; read its page first. |
| `s-heading` | None. The level follows the section nesting. |
| `s-text` | `type` (`generic` | `strong` | `small`), `color` (`base` | `subdued` | `strong`), `tone` (`auto` | `neutral` | `info` | `success` | `caution` | `warning` | `critical`). Text is a block here, not inline; put an icon or badge beside it with an inline `s-stack`. |
| `s-icon` | `type` (a POS icon name; its page has the list), `tone`, `color`, `size` (a spacing-scale keyword). |
| `s-image` | `src`, `alt`, `objectFit` (`contain` | `cover`), `inlineSize` (`fill` | `auto`), `borderRadius`. |
| `s-embed` | `src`, `type` (`text/html` | `text/plain` | `application/pdf`), size attributes. A print preview; a direct child of the screen. |
