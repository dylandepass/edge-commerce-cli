import checkout from '../../scripts/commerce/checkout-config.js';
import { localizeWidget, t } from '../../scripts/commerce/i18n.js';
import site from '../../scripts/commerce/site-config.js';
import { createReviewFlow, paymentState } from '../../scripts/commerce/review-flow.js';

function createOrderDetails(order) {
  const heading = document.createElement('h2');
  heading.textContent = t('review.heading');

  const items = document.createElement('ul');
  for (const item of order.items || []) {
    const li = document.createElement('li');
    li.textContent = t('review.item', { name: item.name || item.sku, quantity: item.quantity });
    items.append(li);
  }

  const total = document.createElement('p');
  const amount = Number(order.total);
  const formattedTotal =
    order.total != null && Number.isFinite(amount)
      ? new Intl.NumberFormat(site.locale, { style: 'currency', currency: site.currency }).format(
          amount,
        )
      : t('review.seeDetails');
  total.textContent = t('review.total', { total: formattedTotal });

  const address = document.createElement('p');
  const addressParts = [
    order.shipping?.address1,
    order.shipping?.city,
    order.shipping?.state,
    order.shipping?.zip,
    order.shipping?.country,
  ];
  address.textContent = t('review.address', { address: addressParts.filter(Boolean).join(', ') });

  return [heading, items, total, address];
}

export default async function decorate(widget) {
  localizeWidget(widget);
  const content = widget.querySelector('.commerce-review-content');
  const id = new URLSearchParams(window.location.search).get('orderId');
  const flow = createReviewFlow();
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = t('review.loading');
  content.replaceChildren(status);

  try {
    const order = await flow.lookup(id);
    if (paymentState(order) !== 'review') {
      status.textContent = t('review.unavailable');
      return;
    }

    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.textContent = t('review.confirm');

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = t('review.cancel');

    status.textContent = t('review.approved');
    content.replaceChildren(...createOrderDetails(order), status, confirm, cancel);

    const busy = (value) => {
      confirm.disabled = value;
      cancel.disabled = value;
    };

    confirm.addEventListener('click', async () => {
      busy(true);
      status.textContent = t('review.confirming');
      let settling = false;

      try {
        const outcome = await flow.confirm(id);
        if (outcome === 'completed') {
          window.location.assign(`${checkout.routes.complete}?orderId=${encodeURIComponent(id)}`);
        } else {
          settling = true;
          status.textContent = t('review.processing');

          const link = document.createElement('a');
          link.href = `${checkout.routes.complete}?orderId=${encodeURIComponent(id)}`;
          link.textContent = t('review.checkStatus');
          status.after(link);
        }
      } catch {
        status.textContent = t('review.confirmFailed');
      } finally {
        if (!settling) busy(false);
      }
    });

    cancel.addEventListener('click', async () => {
      busy(true);
      try {
        await flow.cancel(id);
        window.location.assign(checkout.routes.cancel);
      } catch {
        status.textContent = t('review.cancelFailed');
      } finally {
        busy(false);
      }
    });
  } catch {
    status.textContent = t('review.lookupFailed');
  }
}
