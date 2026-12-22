-- Contact shadow under product cut-outs.
--
-- showShadow = app_content.product_shadows_enabled
--          AND products.image_has_alpha
--          AND products.shadow_enabled
--
-- image_has_alpha is never written by hand. Every public image goes through
-- uploadPublicImage (packages/server-media), which records whether the WebP
-- really has transparent pixels on its media_assets row. The trigger below
-- copies that onto the product whenever image_url changes, so every writer
-- (admin save, partner photo approval, the cut-out worker, new partner
-- products) gets it right, and a pending partner photo changes nothing
-- until it is approved onto image_url.

ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS has_alpha boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS media_assets_public_url_idx
  ON public.media_assets(public_url) WHERE public_url IS NOT NULL;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS image_has_alpha boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS shadow_enabled boolean NOT NULL DEFAULT true,
  -- The upload before background removal, so admin can switch back.
  ADD COLUMN IF NOT EXISTS original_image_url text NULL
    CHECK (original_image_url IS NULL OR (original_image_url ~ '^https://[^\s]+$' AND length(original_image_url) <= 2048));

CREATE OR REPLACE FUNCTION public.sync_product_image_alpha()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.image_url IS DISTINCT FROM OLD.image_url THEN
    NEW.image_has_alpha := COALESCE((
      SELECT m.has_alpha FROM public.media_assets m
      WHERE m.public_url = NEW.image_url AND m.status = 'ready'
      ORDER BY m.created_at DESC LIMIT 1
    ), false);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS products_sync_image_alpha ON public.products;
CREATE TRIGGER products_sync_image_alpha
  BEFORE INSERT OR UPDATE OF image_url ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_image_alpha();

-- Master switch: one design kill switch for every product shadow, served by
-- GET /app-config. app_content.updated_by / updated_at record who changed it.
ALTER TABLE public.app_content
  ADD COLUMN IF NOT EXISTS product_shadows_enabled boolean NOT NULL DEFAULT true;
