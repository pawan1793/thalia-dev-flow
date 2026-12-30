# Admin extensions

Blocks, actions and settings that an app adds to Shopify admin pages. Checked against the docs on 2026-12-30, API version 2026-10.

Docs: `https://shopify.dev/docs/api/admin-extensions/latest/web-components/<category>/<tag without s->`. Add `.md` for plain text.

## Setup

```toml
api_version = "2026-10"

[[extensions]]
type = "ui_extension"
name = "Product information"
handle = "product-information"

  [[extensions.targeting]]
  target = "admin.product-details.block.render"
  module = "./src/ProductBlock.tsx"
```

```tsx
import {render} from 'preact';

export default () => {
  render(<Extension />, document.body);
};

function Extension() {
  const productId = shopify.data.selected?.[0]?.id;
  return (
    <s-admin-block heading="Product information">
      <s-text>Product ID: {productId}</s-text>
    </s-admin-block>
  );
}
```

- MUST: Preact, a default export, and `render(…, document.body)`. Keep any other import the generated template has.
- MUST: keep the compiled bundle under 64 KB. Shopify rejects a larger one at deploy, so a new dependency is rarely affordable.
- `name` is 5 to 30 characters. The CLI writes `uid`; leave it alone.
- The `shopify` global: `shopify.data` (the selected resources), `shopify.query()` (Admin GraphQL as the current user), `shopify.navigation.navigate()`, `shopify.auth.idToken()`, `shopify.i18n`, `shopify.storage`, `shopify.intents`, `shopify.extension`. Read the Standard API page before using a member not listed here, `shopify.close` included.
- Network: a `fetch()` to the app's own backend gets an ID token in its `Authorization` header, and a relative URL resolves against `app_url`. The backend must allow CORS from `https://extensions.shopifycdn.com` and answer the preflight `OPTIONS` without requiring that token.

## Root component

The target decides the root. It is the outermost element and there is exactly one.

| Target | Root | Attributes and slots |
|---|---|---|
| `admin.*.action.render`, `admin.*.selection-action.render` | `s-admin-action` | `heading`, `loading`. Slots: `primary-action` and `secondary-actions`, one `s-button` each. It renders as a modal. |
| `admin.*.block.render`, `*.configuration.render`, `*.reorder.render` | `s-admin-block` | `heading`, `collapsedSummary` (cut after 30 characters). Content taller than 300px gets a "Show more" button that cannot be removed. |
| `admin.*.print-action.render` | `s-admin-print-action` | `src`: the URL of an HTML, PDF or image document. Without it the print button is disabled. |
| `admin.discount-details.function-settings.render`, `admin.settings.order-routing-rule.render`, `admin.settings.validation.render` | `s-function-settings` | Events: `submit`, `reset`. It drives the admin's save bar itself. |

- `heading` defaults to the extension's name; set it when the name does not describe the content.
- `collapsedSummary`: the property table spells it this way, while the docs' own example writes `collapsed-summary`. Set `collapsedSummary` in JSX and check that the summary shows.
- NEVER: `s-page`, `s-modal`, `s-app-nav` or the save bar. They do not exist here. A confirmation inside an action goes in the action's own content.

## Forms

- `s-form` works in block, configuration, function-settings and `admin.app.intent.render` targets, not in action targets. An action saves from its `primary-action` button.
- MUST: handle `submit` on `s-form`; it never posts anything itself. Pass the save promise to `event.waitUntil(promise)`, called synchronously inside the handler, not after an `await` or a timeout.
- MUST: handle `reset` to put the fields back.
- A button with `type="submit"` or `type="reset"` drives the form, and Enter in any field submits it.
- Use `s-function-settings` in place of `s-form` in the three function-settings targets.

## Tags

- **Actions** (`actions/`): `s-button`, `s-button-group`, `s-clickable`, `s-clickable-chip`, `s-link`, `s-menu`, `s-popover`
- **Feedback** (`feedback-and-status-indicators/`): `s-badge`, `s-banner`, `s-spinner`
- **Forms** (`forms/`): `s-checkbox`, `s-choice-list` with `s-choice`, `s-color-field`, `s-color-picker`, `s-date-field`, `s-date-picker`, `s-drop-zone`, `s-email-field`, `s-form`, `s-function-settings`, `s-money-field`, `s-number-field`, `s-password-field`, `s-search-field`, `s-select` with `s-option` and `s-option-group`, `s-switch`, `s-text-area`, `s-text-field`, `s-url-field`
- **Layout** (`layout-and-structure/`): `s-box`, `s-divider`, `s-grid` with `s-grid-item`, `s-ordered-list` and `s-unordered-list` with `s-list-item`, `s-query-container`, `s-section`, `s-stack`, `s-table` with `s-table-header-row`, `s-table-header`, `s-table-body`, `s-table-row`, `s-table-cell`
- **Media** (`media-and-visuals/`): `s-avatar`, `s-icon`, `s-image`, `s-thumbnail`
- **Settings and templates** (`settings-and-templates/`): `s-admin-action`, `s-admin-block`, `s-admin-print-action`
- **Typography** (`typography-and-content/`): `s-chip`, `s-heading`, `s-paragraph`, `s-text`, `s-tooltip`

Not here: `s-empty-state`, `s-progress`, `s-number`, and every tag in the root-component NEVER above. Native `<svg>` markup is allowed from an allowlist (see `media-and-visuals/inline-svg`); `script`, `style`, `class`, inline `style` and `on*` handlers in it are dropped silently.

## Attributes

The components shared with App Home take the same attributes and values as in [app-home.md](app-home.md): `s-button` (`variant` `auto` | `primary` | `secondary` | `tertiary`; `tone` `auto` | `neutral` | `critical`), `s-banner`, `s-badge`, `s-stack`, `s-grid`, `s-box`, `s-section`, `s-table`, the form fields, `s-text`, `s-heading`, `s-icon` and `s-image`. `s-popover` is opened by `commandFor` on a button and is not a modal. `s-tooltip` works on desktop only.
