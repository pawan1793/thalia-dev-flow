# Checkout extensions

UI an app adds to checkout and the thank-you page. Checked against the docs on 2026-12-30, API version 2026-10.

Docs: `https://shopify.dev/docs/api/checkout-ui-extensions/latest/web-components/<category>/<tag without s->`. Add `.md` for plain text.

## Setup

```toml
api_version = "2026-10"

[[extensions]]
type = "ui_extension"
name = "My checkout UI extension"
handle = "my-checkout-extension"

  [[extensions.targeting]]
  target = "purchase.checkout.block.render"
  module = "./src/Checkout.tsx"
```

```tsx
import '@shopify/ui-extensions/preact';
import {render} from 'preact';

export default function extension() {
  render(<Extension />, document.body);
}

function Extension() {
  return <s-text>Subtotal: {shopify.cost.subtotalAmount.value.amount}</s-text>;
}
```

- MUST: Preact, a default export, and `render(…, document.body)`.
- NEVER: touch `window` or the DOM, or render a plain HTML element (`<div>`, `<span>`, `<p>`). The code runs in a Web Worker; `document.body` is only the render root, and only Shopify's `s-*` elements render.
- MUST: keep the compiled bundle under 64 KB. Shopify rejects a larger one at deploy.
- The `shopify` global holds checkout data as signals; read them with `.value`, for example `shopify.cost.subtotalAmount.value`, `shopify.buyerIdentity`, `shopify.shippingAddress?.value`. Writes go through its methods, such as `shopify.applyAttributeChange()`. Read the target's API page for the members it offers.
- Capabilities live under `[extensions.capabilities]`: `api_access`, `network_access` (needed for any `fetch`), `block_progress` (needed to stop the buyer going on), `collect_buyer_consent`.
- Extensions on the information, shipping and payment steps run only on Shopify Plus stores. Say so in the plan when a target is on those steps.
- SHOULD: batch changes to checkout and apply only what changed; they are rate limited.

## Not here

`s-page`, `s-table`, `s-button-group`, `s-menu`, `s-empty-state`, `s-avatar`, `s-thumbnail`, `s-search-field`, `s-color-field`, `s-option-group`, App Bridge and the save bar. Show product images with `s-product-thumbnail`, and loading text with `s-skeleton-paragraph`.

## Tags

- **Actions** (`actions/`): `s-button`, `s-clickable`, `s-clickable-chip`, `s-clipboard-item`, `s-link`, `s-press-button`
- **Feedback** (`feedback-and-status-indicators/`): `s-announcement`, `s-badge`, `s-banner`, `s-progress`, `s-spinner`
- **Forms** (`forms/`): `s-checkbox`, `s-choice-list` with `s-choice`, `s-consent-checkbox`, `s-consent-phone-field`, `s-date-field`, `s-date-picker`, `s-drop-zone`, `s-email-field`, `s-form`, `s-money-field`, `s-number-field`, `s-password-field`, `s-phone-field`, `s-select` with `s-option`, `s-switch`, `s-text-area`, `s-text-field`, `s-url-field`
- **Layout** (`layout-and-structure/`): `s-box`, `s-divider`, `s-grid` with `s-grid-item`, `s-query-container`, `s-scroll-box`, `s-section`, `s-stack`
- **Media** (`media-and-visuals/`): `s-icon`, `s-image`, `s-map` with `s-map-marker`, `s-payment-icon`, `s-product-thumbnail`, `s-qr-code`
- **Overlays** (`overlays/`): `s-chat`, `s-modal`, `s-popover`, `s-sheet`, `s-tooltip`
- **Typography** (`typography-and-content/`): `s-abbreviation`, `s-chip`, `s-details` with `s-summary`, `s-heading`, `s-ordered-list` and `s-unordered-list` with `s-list-item`, `s-paragraph`, `s-skeleton-paragraph`, `s-text`, `s-time`

## Attributes that differ from the admin

Every component also takes `id`. Layout attributes on `s-stack`, `s-grid`, `s-box` and `s-scroll-box` are the App Home ones, except `background` is `base` | `subdued` | `transparent` and `borderRadius` adds `max`.

| Tag | Attributes |
|---|---|
| `s-button` | `variant` (`auto` | `primary` | `secondary`; no `tertiary`), `tone` (`auto` | `neutral` | `critical`), `type` (`button` | `submit`; no `reset`), `target` (`auto` | `_blank`), `command` adds `--copy`, `inlineSize`, `loading`, `disabled`, `href`, `commandFor`, `interestFor`, `accessibilityLabel`. No `icon`. |
| `s-link` | `href`, `target`, `tone` (`auto` | `neutral`), `command`, `commandFor`, `interestFor`, `lang`, `accessibilityLabel`. No disabled state. |
| `s-clipboard-item` | `text`. A button or link copies it with `commandFor` and `command="--copy"`. Events: `copy`, `copyerror`. |
| `s-press-button` | `pressed`, `defaultPressed`, `loading`, `disabled`, `inlineSize`, `accessibilityLabel`. |
| `s-badge` | `tone` (`auto` | `neutral` | `critical`), `color` (`base` | `subdued`), `size` (`small-100` | `small` | `base`), `icon`, `iconPosition` (`start` | `end`). |
| `s-banner` | `heading`, `tone` (`auto` | `info` | `success` | `warning` | `critical`), `dismissible`, `collapsible`, `hidden`. No action slots. |
| `s-section` | `heading`, `padding` (`base` | `none`), `accessibilityLabel`. Slots: `primary-action`, `secondary-actions`. |
| `s-heading` | `accessibilityRole` only. No size attribute. |
| `s-text` | `type` (`generic` | `strong` | `emphasis` | `small` | `address` | `mark` | `redundant` | `offset`), `color` (`base` | `subdued`), `tone` (`auto` | `neutral` | `info` | `success` | `warning` | `critical` | `custom`), `display`, `dir`, `lang`. No `fontSize` or `fontWeight`. |
| `s-paragraph` | `type` (`paragraph` | `small`), `textAlign` (`start` | `end` | `center` | `auto`), `color`, `tone`. |
| Form fields | `label`, `name`, `value`, `defaultValue`, `error`, `required`, `disabled`, `readOnly`, `autocomplete`. No `details` and no `placeholder` on text fields. `s-text-field` and `s-number-field` take `prefix`, `suffix`, `icon` and an `accessory` slot. |
| `s-select` | `label`, `name`, `value`, `error`, `placeholder`, `required`, `disabled`. `s-option` only. |
| `s-choice-list` | `label`, `name`, `values`, `multiple`, `variant` (`auto` | `list` | `inline` | `block` | `grid`), `error`. `s-choice` slots: `details`, `secondaryContent`, `selectedContent`. |
| `s-checkbox`, `s-switch` | `label`, `name`, `value`, `checked`, `defaultChecked`, `disabled`, `command`, `commandFor`, `accessibilityLabel`. Checkbox adds `error` and `required`. |
| `s-consent-checkbox`, `s-consent-phone-field` | As checkbox and phone field, plus `policy="sms-marketing"`. |
| `s-form` | Event: `submit`. A button with `type="submit"` submits it. |
| `s-modal` | `heading`, `size` (`small-100` | `small` | `base` | `large` | `large-100` | `max`), `padding`, `accessibilityLabel`. Slots: `primary-action`, `secondary-actions`. Method: `hideOverlay()`. One at a time. |
| `s-sheet` | `heading`, `defaultOpen`, `accessibilityLabel`. Slots: `primary-action`, `secondary-actions`. For consent and privacy notices only; needs the Customer Privacy capability. |
| `s-details` | `open`, `defaultOpen`, `toggleTransition`. Child `s-summary` is the visible line. Events: `toggle`, `aftertoggle`. |
| `s-icon` | `type` (a checkout icon name; a smaller set than the admin's), `tone`, `size` (`small-200` | `small-100` | `small` | `base` | `large` | `large-100`). |
| `s-product-thumbnail` | `src`, `alt`, `size` (`small-100` | `small` | `base`), `totalItems`. |
| `s-spinner` | `accessibilityLabel`, `size` (`small-100` | `small` | `base` | `large` | `large-100`). |
| `s-progress` | `value`, `max`, `tone` (`auto` | `critical`), `accessibilityLabel`. |
| `s-announcement` | Thank-you page only, target `purchase.thank-you.announcement.render`. |
| `s-chat` | Targets `purchase.checkout.chat.render` and `purchase.thank-you.chat.render` only. |

`s-tooltip` does not work on touch devices, so never put needed information in one.
