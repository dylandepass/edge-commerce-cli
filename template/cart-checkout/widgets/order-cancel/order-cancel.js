import checkout from '../../scripts/commerce/checkout-config.js';
import { localizeWidget, t } from '../../scripts/commerce/i18n.js';

export default function decorate(widget) {
  localizeWidget(widget);
  const content = widget.querySelector('.commerce-cancel-content');
  const title = document.createElement('h2');
  title.textContent = t('cancel.heading');
  const reason = new URLSearchParams(window.location.search).get('reason');
  const message = document.createElement('p');
  message.textContent =
    reason === 'customer_cancelled' ? t('cancel.byCustomer') : t('cancel.failed');
  const link = document.createElement('a');
  link.href = checkout.routes.cart;
  link.textContent = t('cancel.return');
  content.replaceChildren(title, message, link);
}
