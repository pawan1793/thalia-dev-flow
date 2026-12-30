# Customer account extensions

Pages, blocks and order actions an app adds to a shop's customer accounts. Checked against the docs on 2026-12-30, API version 2026-10.

Docs: `https://shopify.dev/docs/api/customer-account-ui-extensions/latest/web-components/<category>/<tag without s->`. Add `.md` for plain text.

## Setup

```toml
api_version = "2026-10"

[[extensions]]
type = "ui_extension"
name = "Loyalty program"
handle = "loyalty-program-extension"

  [[extensions.targeting]]
  target = "customer-account.order-status.block.render"
  module = "./src/OrderStatusBlock.tsx"

  [extensions.capabilities]
  api_access = true
  network_access = true
```

```tsx
import {render} from 'preact';

export default () => {
  render(<Extension />, document.body);
};

function Extension() {
  return <s-text>Order {shopify.order.value?.name}</s-text>;
}
```

- MUST: Preact, a default export, and `render(…, document.body)`. Keep any other import the generated template has.
- NEVER: touch `window` or the DOM, or render a plain HTML element. The code runs in a Web Worker; `document.body` is only the render root, and only Shopify's `s-*` elements render.
- MUST: keep the compiled bundle under 64 KB, or 128 KB for a full-page extension.
- The `shopify` global: `shopify.order` (a signal; read `.value`), `shopify.authenticatedAccount`, `shopify.navigation.navigate()`, `shopify.sessionToken.get()`, `shopify.query()` (Storefront API). Read the target's API page for the rest.
- Network: `network_access = true`, also switched on in the Dev Dashboard, and the server must answer with `Access-Control-Allow-Origin: *` because the worker has a null origin.
- App-owned metafields use the `$app` namespace.

## Root component

| Target | Root | Attributes and slots |
|---|---|---|
| `customer-account.page.render`, `customer-account.order.page.render` | `s-page` | `heading`, `subheading`, `inlineSize` (`base` | `large`). Slots: `primary-action` (one `s-button`), `secondary-actions`, `breadcrumb-actions` (one `s-button` with an `accessibilityLabel`). Only buttons go in the slots. |
| `customer-account.order.action.render` | `s-customer-account-action` | `heading` (required). Slots: `primary-action` (one `s-button`), `secondary-actions`. It renders as a modal and holds one step; no multi-step flow. |
| `customer-account.*.block.render` | none | Render the content directly, usually an `s-section` or `s-stack`. |

## Tags

- **Actions** (`actions/`): `s-button`, `s-button-group`, `s-clickable`, `s-clickable-chip`, `s-clipboard-item`, `s-customer-account-action`, `s-link`, `s-menu`, `s-press-button`
- **Feedback** (`feedback-and-status-indicators/`): `s-announcement`, `s-badge`, `s-banner`, `s-progress`, `s-spinner`
- **Forms** (`forms/`): `s-checkbox`, `s-choice-list` with `s-choice`, `s-date-field`, `s-date-picker`, `s-drop-zone`, `s-email-field`, `s-form`, `s-money-field`, `s-number-field`, `s-password-field`, `s-phone-field`, `s-select` with `s-option`, `s-switch`, `s-text-area`, `s-text-field`, `s-url-field`
- **Layout** (`layout-and-structure/`): `s-box`, `s-divider`, `s-grid` with `s-grid-item`, `s-page`, `s-query-container`, `s-scroll-box`, `s-section`, `s-stack`
- **Media** (`media-and-visuals/`): `s-avatar`, `s-icon`, `s-image`, `s-image-group`, `s-map` with `s-map-marker`, `s-payment-icon`, `s-product-thumbnail`, `s-qr-code`
- **Overlays** (`overlays/`): `s-modal`, `s-popover`, `s-sheet`, `s-tooltip`
- **Typography** (`typography-and-content/`): `s-abbreviation`, `s-chip`, `s-details` with `s-summary`, `s-heading`, `s-ordered-list` and `s-unordered-list` with `s-list-item`, `s-paragraph`, `s-skeleton-paragraph`, `s-text`, `s-time`

Not here: `s-table`, `s-empty-state`, `s-thumbnail`, `s-search-field`, `s-color-field`, `s-option-group`, `s-chat`, the consent fields, App Bridge and the save bar.

## Attributes

The components shared with checkout take the attributes and values in [checkout.md](checkout.md): no `tertiary` button, no `icon` on a button, no `details` on a field, `s-text` with `type` in place of font attributes, `s-heading` with no size. What this surface adds:

| Tag | Attributes |
|---|---|
| `s-button-group` | `accessibilityLabel`. Each child button needs `slot="primary-action"` or `slot="secondary-actions"`. |
| `s-menu` | `accessibilityLabel`. Children: `s-button` items and `s-section` groups. Opened by `commandFor` on a button. |
| `s-avatar` | `src`, `alt`, `initials`, `size` (`small-200` | `small` | `base` | `large` | `large-200`). Events: `load`, `error`. |
| `s-image-group` | `totalItems`. Children: `s-image`. |
| `s-icon` | `type` (a customer-account icon name; its page has the list), `tone`, `size`. |
| `s-form` | Event: `submit`. It posts nothing by itself; handle the event. |
| `s-sheet` | Needs the `collect_buyer_consent` capability. |

Some examples on these docs pages write attributes in kebab-case (`accessibility-label`, `align-items`). Follow the property tables and write camelCase.
