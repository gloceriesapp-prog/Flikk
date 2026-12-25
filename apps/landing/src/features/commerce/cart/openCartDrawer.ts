export const OPEN_CART = 'gloceries:open-cart';
const LAPTOP = '(min-width: 768px)';

/**
 * Laptop: the cart opens beside the page. Phones keep the full /cart page, so
 * the link is left alone. Use as a cart link's onClick.
 */
export function openCartDrawer(event: {
  preventDefault: () => void;
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
}) {
  // New tab and new window clicks still go to the page.
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (!window.matchMedia(LAPTOP).matches) return;
  if (['/cart', '/payment'].includes(window.location.pathname)) return;
  event.preventDefault();
  window.dispatchEvent(new Event(OPEN_CART));
}
