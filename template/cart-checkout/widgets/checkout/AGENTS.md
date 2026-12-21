# Checkout widget

Use `t()` from `../../scripts/commerce/i18n.js` for labels, actions and errors. Put overrides in `scripts/commerce/translations.js`, not DA. Never translate field identifiers or shipping method IDs.

Estimate shipping, preview the exact order payload, then create it with the estimate token. Changes to cart, address, or shipping method require a new preview. PayPal redirects to server-configured review; do not mark approval as paid. Keep address validation customer-owned.
