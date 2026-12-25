// The flags on the admin "Feature flags" page. `key` is what
// admin_set_feature_flag accepts (migration 20261224090000).
export const FLAGS = [
  { key: 'checkout', column: 'checkout_enabled', label: 'New orders',
    off: 'Customers can browse and keep a cart, but nobody can place an order. Orders already placed carry on, and payments already started still settle.' },
  { key: 'online_payments', column: 'online_payments_enabled', label: 'Online payment',
    off: 'UPI, cards and netbanking disappear from checkout. Cash on delivery stays.' },
  { key: 'cod', column: 'cod_enabled', label: 'Cash on delivery',
    off: 'Cash disappears from checkout. Online payment stays.' },
  { key: 'welcome_offer', column: 'welcome_offer_enabled', label: 'Welcome offer',
    off: 'New customers pay the normal delivery fee. Switching it on here is not enough to start the offer: it also needs its own settings.' },
  { key: 'affiliates', column: 'affiliates_enabled', label: 'Affiliates',
    off: 'Affiliate links and codes stop working and earn no new credit. Credit already given stays.' },
  { key: 'festival', column: 'festival_enabled', label: 'Festival mode',
    off: 'The festival greeting, tab and picks are hidden, whatever their own settings say.' },
] as const;
