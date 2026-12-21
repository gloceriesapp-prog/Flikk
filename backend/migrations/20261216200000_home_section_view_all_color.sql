-- Designed-band "View All" button fill for Home "All" tab product sections
-- (white when NULL). Validated by the admin API
-- (apps/admin/src/app/api/home-sections/route.ts); the check only keeps the
-- column a six-digit hex.
ALTER TABLE public.home_sections
  ADD COLUMN IF NOT EXISTS view_all_color text;

ALTER TABLE public.home_sections
  DROP CONSTRAINT IF EXISTS home_sections_view_all_color_check,
  ADD CONSTRAINT home_sections_view_all_color_check CHECK (view_all_color IS NULL OR view_all_color ~ '^#[0-9A-Fa-f]{6}$');
