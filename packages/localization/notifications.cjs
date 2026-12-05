'use strict';
const NOTIFICATION_SOURCES = {
  placed: { title: 'Order received', body: 'Your shop is preparing your order.' },
  packed: { title: 'Your order is packed', body: 'We are getting your delivery ready.' },
  out_for_delivery: {
    title: 'Your order is on the way',
    body: 'Open your order to follow its arrival.',
  },
  delivered: {
    title: 'Order delivered',
    body: 'Your delivery is complete. View your order details.',
  },
  cancelled: {
    title: 'Order cancelled',
    body: 'View your order for cancellation and payment updates.',
  },
  failed: {
    title: 'Delivery update',
    body: 'Open your order for the latest delivery information.',
  },
};
module.exports = { NOTIFICATION_SOURCES };
