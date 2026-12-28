# Completion widget

Use `t()` from `../../scripts/commerce/i18n.js` for status messages and pass the order ID as a value. Keep payment state checks independent of translated text.

Never show success from cached order data, URL parameters, or approval alone. Retrieve the matching order from the Commerce API with tab-scoped email proof and require payment_completed. On lookup failure show a retry state, not thanks. See review flow tests.
