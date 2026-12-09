# Category management

Categories and Quick categories are linked from the same navigation tabs at `/categories` and `/home-categories`. Catalogue categories retain their own taxonomy; Home shortcuts retain their existing destinations and tables.

The Admin shortcut list uses authenticated `GET /api/home-tabs`, including disabled entries, with no caching. Christmas may be synthesized by the customer app from festival settings; when it has no database tab, its Admin entry opens the existing festival editor. Legacy festival names resolve to that editor too.

Sweets may exist only as a built-in customer fallback. Its missing-row entry offers an explicit setup action using the existing authenticated create endpoint. After setup, the normal editor manages its icon, banner, visibility and ordering. Real Sweets or festival rows suppress the synthetic entry so no duplicate is shown. Merely opening the list does not write or publish any content.
