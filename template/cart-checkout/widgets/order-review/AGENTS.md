# Review widget

Use `t()` from `../../scripts/commerce/i18n.js` for headings, actions and payment messages. Keep payment state checks independent of translated text.

Require an API order in payment_requires_confirmation state. Reuse the same idempotency key after uncertain confirmation; prevent concurrent clicks. Preserve cart on pending, error, or cancel. Only a verified payment_completed order may reach success or clear its matching cart.
