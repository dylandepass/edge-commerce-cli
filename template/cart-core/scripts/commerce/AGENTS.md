# Commerce cart contract

Use `t()` from `./i18n.js` for storefront UI strings. Edit `translations.js` for locale overrides, not the English defaults in `labels.js`. Product Bus supplies product facts, DA supplies editorial content, and storefront code owns layout and interactions.

This subtree is customer-owned. Keep storage scoped to the store view, rebase mutations on persisted state, distinguish cart lines by SKU/path/options/custom data, and reject offers with a missing or mismatched price currency rather than relabeling amounts. Never treat a browser price as authoritative. `getOrderItems()` projects only API-supported fields. Preserve the cart until payment is verified. For setup guidance, see the Edge Commerce CLI documentation at https://github.com/dylandepass/edge-commerce-cli/tree/main/docs/commerce. Do not add server secrets or Node runtime imports.
