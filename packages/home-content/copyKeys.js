// Single registry of admin-editable customer copy (app_content.copy, migration
// 100). The customer app's useCopy(key) falls back to `default` here; the admin
// "App content" page lists every key with its default so the founder can see
// exactly what is editable. Add a key here when a new customer string ships.
// kind: 'image' keys hold an https artwork URL (admin shows an uploader);
// blank keeps the app's built-in artwork.
export const COPY_KEYS = {
  'app.rootPromotion.enabled': { default: 'false', hint: 'Show the root promotional sheet', kind: 'toggle' },
  'app.rootPromotion.maxShows': { default: '1', hint: 'Maximum displays per device for this campaign (1–100). Closing or using the button permanently dismisses the campaign, even if the limit is higher.' },
  'app.rootPromotion.campaignId': { default: '', hint: 'Unique campaign ID. Change it to show a new promotion after customers dismiss the previous one.' },
  'app.rootPromotion.imageUrl': { default: '', hint: 'Portrait promotional poster, recommended 900 × 1200. Leave space at the bottom for the button.', kind: 'image' },
  'app.rootPromotion.title': { default: '', hint: 'Accessible description of the promotion' },
  'app.rootPromotion.buttonLabel': { default: 'Explore now', hint: 'Promotional action button text' },
  'app.rootPromotion.buttonUrl': { default: '', hint: 'Optional https destination. Blank closes the promotion without navigating.' },
  'legal.grievanceOfficer.name': { default: 'Nishal', label: 'Grievance Officer name', hint: 'Verified public consumer grievance officer name.' },
  'legal.grievanceOfficer.email': { default: 'hello@gloceries.com', label: 'Grievance email', hint: 'Public inbox monitored for consumer grievances.' },
  'legal.fssaiNumber': { default: '', label: 'Gloceries FSSAI licence', hint: 'Verified 14-digit platform food-business licence only. Blank hides the footer. Seller receipts use each seller’s licence.' },
  'home.delivery.status': { default: '', label: 'Header delivery status', hint: 'Choose the customer header condition here. Hold/unavailable replace the estimate; demand/rain add badges. Checkout availability and fees are unchanged.', kind: 'select', options: [{ value: 'normal', label: 'Normal delivery (estimated time)' }, { value: 'high_demand', label: 'High demand' }, { value: 'rain', label: 'Rain nearby' }, { value: 'rain_and_demand', label: 'Rain + high demand' }, { value: 'on_hold', label: 'Delivery on hold' }, { value: 'unavailable', label: 'Currently unavailable' }] },
  'home.highDemand.enabled': { default: 'false', label: 'High demand', hint: 'High demand indicator beside delivery time. Does not change delivery estimates or fees.', kind: 'toggle' },
  'home.rain.enabled': { default: 'false', label: 'Rain nearby', hint: 'Show the rain delivery notice only when rain is affecting deliveries. Does not change estimates or fees.', kind: 'toggle' },
  'home.deliveryNotice.highDemand': { default: 'High demand nearby. Delivery may take a little longer.', hint: 'Header notice while high demand is enabled. Hides after 4 seconds.' },
  'home.deliveryNotice.rain': { default: 'Rain nearby. Deliveries may take a little longer.', hint: 'Header notice while rain is enabled. Hides after 4 seconds.' },
  'home.deliveryNotice.rainAndDemand': { default: 'Rain and high demand nearby. Delivery may take longer.', hint: 'Single combined notice when both conditions are enabled.' },
  // Home artwork and tiles (blank = built-in artwork / behaviour).
  'home.todayGrid.headerImageUrl': { default: '', hint: 'Home "Today on Gloceries" header artwork across the top of the grid block (wide, 3:1, e.g. 1200x400). Blank = the title in text', kind: 'image' },
  'home.welcome.imageUrl': { default: '', hint: 'Home welcome banner artwork (16:9, e.g. 1920x1080). Blank = built-in artwork', kind: 'image' },
  'home.welcome.label': { default: 'Welcome. Shop the stores you already love.', hint: 'Home welcome banner text read by screen readers' },
  'home.quickCategories.enabled': { default: 'true', label: 'Show Quick categories', hint: 'Show or hide the entire Home quick-category section. Turning it off returns Home to All without deleting categories or content.', kind: 'toggle' },
  'home.quickCategories.groceryImageUrl': { default: '', hint: 'Groceries quick-category tile artwork. Blank = built-in artwork', kind: 'image' },
  'home.categoryTabs.allImageUrl': { default: '', hint: 'Home top category row "All" picture (square, 132x132 px, transparent PNG/WebP). Blank = basket icon', kind: 'image' },
  'home.newForYou.title': { default: 'New for you', hint: 'New for you product section title' },
  'home.newForYou.subtitle': { default: 'Fresh finds, just added.', hint: 'New for you product section subtitle' },
  'home.newForYou.buttonText': { default: 'Explore products', hint: 'New for you product section button label' },
  'home.quickCategories.hiddenTabs': { default: 'Bakery, Bakeries', hint: 'Legacy comma-separated Home shortcut hiding. Per-card Show/Hide in Quick categories & tabs overrides this. Type - to hide none' },
  'home.groceries.headerImageUrl': { default: '', hint: 'Groceries category page header artwork. Blank = built-in artwork', kind: 'image' },
  'search.nearYou.imageUrl': { default: '', hint: 'Search screen "Available near you" banner on top of its product box (wide, about 2.4:1, e.g. 1200x500). Blank = the coastal Udupi sunrise artwork', kind: 'image' },
  'search.nearYou.title': { default: 'Available near you', hint: 'Search screen product box title (shown on the banner, top-left)' },
  'stores.promo.imageUrl': { default: '', hint: 'Store page top banner artwork (16:9, e.g. 1920x1080, same as Home welcome). Blank = built-in artwork', kind: 'image' },
  'stores.requestProduct.imageUrl': { default: '', hint: 'Store list and Categories "Didn\'t find an item?" artwork (square, transparent PNG/WebP, 512x512). Blank = built-in grocery artwork', kind: 'image' },
  // Home "All" tab section headings (a Home Sections title override wins).
  'home.quickCategories.title': { default: 'Quick categories', hint: 'Home quick-categories heading' },
  'home.everydayDairy.title': { default: 'Our Local Favourites', hint: 'Home dairy row heading' },
  'home.preorders.title': { default: 'Pre-order now', hint: 'Home pre-order section heading' },
  'home.preorders.subtitle': { default: 'Book your basket', hint: 'Home pre-order section sub-text' },
  'home.trending.title': { default: 'Popular This Week', hint: 'Home 7-day popular row heading' },
  'home.trending.subtitle': { default: '', hint: 'Home 7-day popular row sub-text' },
  'home.mostBought.title': { default: 'Most Bought Near You', hint: 'Home 30-day most-bought row heading' },
  'home.mostBought.subtitle': { default: '', hint: 'Home most-bought row sub-text' },
  'home.dealsForYou.title': { default: 'Everyday Savings', hint: 'Home savings deals block heading' },
  'home.dealsForYou.subtitle': { default: 'Save more on products worth buying', hint: 'Home savings deals block sub-text' },
  'home.dealsForYou.cta': { default: 'See all deals', hint: 'Home savings deals block button' },
  'home.topRatedStores.title': { default: 'Top Rated Stores Near You', hint: 'Home top-rated stores heading' },
  'home.topRatedStores.subtitle': { default: '', hint: 'Home top-rated stores sub-text' },
  'home.todaysBestDeals.title': { default: 'Today’s Best Deals', hint: 'Home best-deals row heading' },
  'home.priceDrops.title': { default: 'Biggest Price Drops', hint: 'Home price-drop row heading' },
  'home.priceDrops.subtitle': { default: '', hint: 'Home price-drop row sub-text' },
  'home.everydayEssentials.title': { default: 'Daily Essentials', hint: 'Home catalogue grid heading' },
  'home.everydayEssentials.subtitle': { default: '', hint: 'Home catalogue grid sub-text' },
  'home.newOnGloceries.title': { default: 'New on Gloceries', hint: 'Home newly-onboarded stores heading' },
  'home.newOnGloceries.subtitle': { default: '', hint: 'Home new stores sub-text' },
  // Category tabs (Bakery, Protein, Meat & Fish and any admin tab).
  'home.categoryTab.products.title': { default: 'All products', hint: 'Category tab product grid heading' },
  'home.categoryTab.empty.title': { default: 'No products here yet', hint: 'Category tab with no products' },
  'home.categoryTab.empty.subtitle': { default: 'Check back soon — shops near you add new items often.', hint: 'Category tab empty sub-text' },
  'home.bakery.banner.title': { default: 'Baked fresh, every morning.', hint: 'Bakery tab banner heading' },
  'home.bakery.banner.body': { default: 'Bread, buns, and pastries straight from your local bakery — not a warehouse batch from yesterday.', hint: 'Bakery tab banner text' },
  // Store page and wishlist.
  'store.categories.title': { default: 'Shop by category', hint: 'Store page category grid heading' },
  'store.empty.title': { default: 'No items here yet.', hint: 'Store page with no matching products' },
  'wishlist.title': { default: 'Wishlist', hint: 'Wishlist screen title' },
  'wishlist.empty.title': { default: 'Nothing here yet', hint: 'Empty wishlist heading' },
  'wishlist.empty.subtitle': { default: 'Tap the heart on any product to save it here for later.', hint: 'Empty wishlist sub-text' },
  'wishlist.unavailable.note': { default: 'Some saved items are out of stock or their shop is closed right now.', hint: 'Wishlist note when items cannot be bought' },
  // Other screens.
  'home.search.placeholder': { default: '', hint: 'Home search bar text. Blank = rotating product suggestions' },
  'cart.empty.title': { default: 'Your cart is empty', hint: 'Empty cart heading' },
  'cart.empty.subtitle': { default: 'Add something from a store to see it here.', hint: 'Empty cart sub-text' },
  'checkout.placeOrder.cta': { default: 'Select payment method', hint: 'Cart button before a payment method is chosen (opens Choose how to pay)' },
  'orders.empty.title': { default: 'No orders yet.', hint: 'Orders screen heading when there are no orders' },
  'support.hours.text': { default: '', hint: 'Support availability line on the Help screen, e.g. "We reply 7 AM – 10 PM". Blank = hidden' },
  'serviceability.unavailable.title': { default: 'Your Area Could Be Next!', hint: 'Area not serviceable heading' },
};

export function copyDefault(key) {
  return COPY_KEYS[key]?.default ?? '';
}
