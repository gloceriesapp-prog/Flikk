export function emptyOrderState(input: {
  online: boolean;
  error: string | null;
  hasLoaded: boolean;
  storeReady: boolean;
  acceptingOrders: boolean;
}) {
  if (!input.online) return { mode: 'offline', title: 'Waiting for connection', detail: 'Reconnect to check for new orders.', badge: 'Offline' } as const;
  if (input.error) return { mode: 'error', title: 'Could not load your orders', detail: 'Tap Retry above to reconnect to your store.', badge: 'Connection interrupted' } as const;
  if (!input.hasLoaded || !input.storeReady) return { mode: 'loading', title: 'Checking for orders…', detail: 'Getting your store’s latest orders.', badge: 'Checking your store' } as const;
  if (!input.acceptingOrders) return { mode: 'closed', title: 'Your store is closed', detail: 'Open your store to receive new orders.', badge: 'Store closed' } as const;
  return { mode: 'waiting', title: 'Waiting for new orders', detail: 'New orders will appear here automatically.', badge: 'Listening for orders' } as const;
}

export function shouldAnimateOrderSearch(waiting: boolean, focused: boolean, foreground: boolean, reducedMotion: boolean) {
  return waiting && focused && foreground && !reducedMotion;
}
