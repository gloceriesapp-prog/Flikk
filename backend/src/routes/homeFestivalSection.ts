// GET /home/festival-section — Home's "All" tab FestivalPicksSection.tsx,
// real data now (migration 018_festival_section.sql). Same
// PRODUCT_WITH_VARIANTS_SELECT shape routes/stores.ts's own product feeds
// use (deals/catalog/similar) — apps/customer's mapApiProduct (api/products.ts)
// already knows how to turn this exact row shape into its Product type,
// no separate mapping needed here.
//
// Admin curates this via its own Next.js API routes (apps/admin/src/app/api/
// festival-section/*, service-role Supabase writes) — this route is
// read-only, same public/cached convention as /home-tabs.
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { getFeatureFlags } from '../lib/platformSettings.js';
import { applyCustomerPrices } from '../lib/customerPrice.js';
import { premiumSectionKeys, withPremiumCard } from '../lib/premiumCards.js';

export const homeFestivalSectionRouter = Router();

const PRODUCT_WITH_VARIANTS_SELECT =
  '*, stores!inner(name, is_active, open_time, close_time, availability_override, availability_override_until, fssai_number, address_line, city, district, photo_url), product_variants(*), product_options(stock_quantity, id, name, image_url, extra_image_urls, sort_order, is_available, price_overrides)';

homeFestivalSectionRouter.get('/', async (_req, res, next) => {
  try {
    if (!(await getFeatureFlags()).festival) {
      res.json(null);
      return;
    }
    const { data: section, error: sectionError } = await supabase
      .from('festival_sections')
      .select('id, title')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();
    if (sectionError) throw sectionError;
    if (!section) {
      res.json(null);
      return;
    }

    const { data: links, error: linksError } = await supabase
      .from('festival_section_products')
      .select(`sort_order, products!inner(${PRODUCT_WITH_VARIANTS_SELECT})`)
      .eq('festival_section_id', section.id)
      .eq('products.approval_status', 'approved').eq('products.customer_visible', true)
      .is('products.quick_tab_key', null)
      .order('sort_order');
    if (linksError) throw linksError;

    const products = (links ?? []).map((link) => link.products);
    const premium = (await premiumSectionKeys()).has('festival-picks');
    res.json({
      title: section.title,
      products: applyCustomerPrices(premium ? products.map(withPremiumCard) : products),
    });
  } catch (err) {
    next(err);
  }
});
