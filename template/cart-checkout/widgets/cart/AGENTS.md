# Cart widget

Use `t()` from `../../scripts/commerce/i18n.js` for cart text and accessible names. Pass product names and counts as values, not translation keys. Put overrides in `scripts/commerce/translations.js`, not DA.

Render each line using its stable line ID, not SKU alone. Keep quantity/removal accessible. The cart and API order projection live in `scripts/commerce/cart.js`. Cart-origin PayPal Express previews shipping and rejects stale cart snapshots; approval routes to review and does not clear the cart. Keep the cart widget's checkout action and PayPal Express action in the same order summary.
