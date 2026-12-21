import { createReviewFlow } from '../../scripts/commerce/review-flow.js';
import { localizeWidget, t } from '../../scripts/commerce/i18n.js';
import site from '../../scripts/commerce/site-config.js';

export default async function decorate(widget) {
  localizeWidget(widget);
  const content = widget.querySelector('.commerce-complete-content');
  const id = new URLSearchParams(window.location.search).get('orderId');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = t('complete.checking');
  content.replaceChildren(status);
  try {
    const flow = createReviewFlow();
    const { order, state } = await flow.completion(id);
    if (state !== 'completed') {
      status.textContent = state === 'pending' ? t('complete.pending') : t('complete.unpaid');
      return;
    }
    flow.clearIfMatched(id);
    try {
      sessionStorage.removeItem(`edge-commerce:checkout-form:v1:${site.storeView}`);
    } catch {
      /* Optional draft. */
    }
    const title = document.createElement('h2');
    title.textContent = t('complete.thanks');
    status.textContent = t('complete.confirmation', { id: order.id });
    content.replaceChildren(title, status);
  } catch {
    status.textContent = t('complete.unverified');
  }
}
