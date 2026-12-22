-- Home "All" tab product sections can be drawn as a designed band, like the
-- product bands on the Grocery/Fresh/Non Veg tabs (packages/home-content
-- bandThemes.js). The band uses band_theme when set, otherwise the row's
-- existing bg_color; text_color colours the heading on the band. Validated by
-- the admin API (apps/admin/src/app/api/home-sections/route.ts); the checks
-- below only keep the columns well-formed.
ALTER TABLE public.home_sections
  ADD COLUMN IF NOT EXISTS band boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS band_theme text,
  ADD COLUMN IF NOT EXISTS text_color text;

ALTER TABLE public.home_sections
  DROP CONSTRAINT IF EXISTS home_sections_band_theme_check,
  ADD CONSTRAINT home_sections_band_theme_check CHECK (band_theme IS NULL OR band_theme ~ '^[A-Za-z]{1,32}$'),
  DROP CONSTRAINT IF EXISTS home_sections_text_color_check,
  ADD CONSTRAINT home_sections_text_color_check CHECK (text_color IS NULL OR text_color ~ '^#[0-9A-Fa-f]{6}$');
