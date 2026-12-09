# Parivar catalogue import

Imports exactly the supplied 104 image codes into the existing **Sweets & Chocolates → Indian Sweets** category. Counter codes organise customer shelves; they do not create extra categories. Real products remain editable and searchable in Admin inventory.

1. `python3 scripts/parivar/prepare-manifest.py /path/to/download /tmp/parivar-manifest.json`
2. `node scripts/parivar/prepare-images.mjs /tmp/parivar-manifest.json /tmp/parivar-prepared scripts/parivar/reviewed-logo-regions.json`
3. Inspect the generated contact sheets. Reconstructed logo regions are not lossless recovery. The reviewed coordinates are tied to SHA-256 hashes of these exact sources, never applied to unrelated uploads.
4. Inject credentials at runtime using the project's `asm-exec` workflow. Run `node scripts/parivar/import-products.mjs /tmp/parivar-prepared/manifest.json --store=STORE_UUID` for a read-only dry-run. The connection must match Mumbai. The December 9 execution used an explicitly approved, one-time local Admin credential exception because Secrets Manager was empty.
5. Add `--apply` to publish the reviewed import. Initial stock defaults to **zero**; `--stock=COUNT` requires an actual confirmed pack count. Existing matching 1 kg stock is preserved when no override is supplied. Other pack sizes are replaced through the catalogue's transaction and reservation checks.

Prices were visually checked against `parivar 1.pdf` page 1. Chat Sev, Chat Corn and Thukudy use the user's explicit ₹1 override. Every listing is **1 kg**, including the PDF's small Bengali/packet amounts, as requested. No MRP, discount or platform markup is invented.

The importer matches existing names within the chosen store, refuses ambiguous duplicates, journals uploaded assets and saved products, and can resume after failure. It uses the established media-assets/R2 pipeline and the keep-original scope so background workers cannot strip these scenes. Product and pack writes use existing transactional RPCs. It never deletes unrelated products or source images. Final read-back verifies all 104 names, images, category links, pack sizes and prices.

Customer shelves use one cached, paginated sweets-category query shared across all sections. Empty/missing inventory never falls back to dummy names or prices. Existing custom frames remain; actual photos and stock-aware Add controls replace the design samples. Only the real 1 kg pack is offered.
