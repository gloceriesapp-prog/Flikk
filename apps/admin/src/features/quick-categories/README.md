# Category management

Categories and Quick categories are linked from the same navigation tabs at `/categories` and `/home-categories`. Catalogue categories retain their own taxonomy; Home shortcuts retain their existing destinations and tables.

The Admin shortcut list uses authenticated `GET /api/home-tabs`, including disabled entries, with no caching. Christmas may be synthesized by the customer app from festival settings; when it has no database tab, its Admin entry opens the existing festival editor. Legacy festival names resolve to that editor too.

Sweets may exist only as a built-in customer fallback. Its missing-row entry offers an explicit setup action using the existing authenticated create endpoint. After setup, the normal editor manages its icon, banner, visibility and ordering. Real Sweets or festival rows suppress the synthetic entry so no duplicate is shown. Merely opening the list does not write or publish any content.


Header banners live at `/quick-category-banners`, linked from the Quick categories navigation. Every managed/custom tab has a separate stable image key in app content; All and Pre-order are excluded. Uploads are landscape banners (1620 × 600 recommended), separate from small tab icons and in-feed advertising posters. Saving refreshes the singleton and uses its revision fence, preserving unrelated copy and section documents. Clearing an override restores existing tab artwork or a bundled temporary placeholder. Customer app config invalidation applies saved changes without resetting product selections. Sweets, Udupi and festival headers retain their decorations.

Festival header and welcome-background colours at `/festival-greeting` support both a colour picker and an editable CSS hex-code field. Both controls share the same value; enter `#` followed by six hexadecimal digits. Invalid or incomplete codes must be corrected before saving, matching the existing API colour format.
