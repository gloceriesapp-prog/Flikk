# translate-catalogue

Fills Kannada names for products, categories, stores and home tabs (customer
app Kannada mode) with free, local tools. Writes go through
`save_localization_batch` as `origin = 'machine'`, actor `indictrans2`.

- Never overwrites an admin's (human) translation.
- Brand names stay English; pack sizes and numbers are kept exactly.
- Dry run by default: writes a review CSV. `--apply` publishes.
- Only catalogue names are read; no customer data is touched.

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-indictrans2.txt      # or requirements.txt for --engine drafts
export SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=...   # never commit these
python translate_catalogue.py --from-db --engine indictrans2 --out review.csv   # check the CSV
python translate_catalogue.py --from-db --engine indictrans2 --apply
```

On Colab: upload this folder, `pip install -r requirements-indictrans2.txt`,
then run the same commands (GPU makes the 200M model fast).

`--engine drafts` reuses `packages/localization/drafts/kn-product-names.json`
with the brand restored to English (no model download).

New products stay English in the app until this runs again or an admin types
the Kannada name (Admin → product → Kannada name & search aliases).

Tests: `python -m unittest test_translate_catalogue.py`.
