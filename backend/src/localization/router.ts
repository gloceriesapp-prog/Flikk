import { Router } from 'express';
import { createHash } from 'node:crypto';
import { supabase } from '../db/supabase.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { isLocale, FIELDS } from '../../../packages/localization/config.cjs';
export const localizationRouter = Router();
localizationRouter.get(
  '/preference',
  requireAuth,
  requireRole('customer'),
  async (req: AuthedRequest, res, next) => {
    try {
      const { data, error } = await supabase
        .from('customer_language_preferences')
        .select('locale')
        .eq('customer_id', req.user!.id)
        .maybeSingle();
      if (error) throw error;
      res.setHeader('Cache-Control', 'no-store');
      res.json({ locale: isLocale(data?.locale) ? data.locale : 'en' });
    } catch (error) {
      next(error);
    }
  },
);
localizationRouter.patch(
  '/preference',
  requireAuth,
  requireRole('customer'),
  async (req: AuthedRequest, res, next) => {
    try {
      if (
        !req.body ||
        Object.keys(req.body).some((key) => key !== 'locale') ||
        !isLocale(req.body.locale)
      )
        throw new AppError(400, 'INVALID_LANGUAGE', 'Choose a supported language.');
      const { error } = await supabase
        .from('customer_language_preferences')
        .upsert(
          {
            customer_id: req.user!.id,
            locale: req.body.locale,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'customer_id' },
        );
      if (error) throw error;
      res.setHeader('Cache-Control', 'no-store');
      res.json({ locale: req.body.locale });
    } catch (error) {
      next(error);
    }
  },
);
localizationRouter.get('/ui', async (req, res, next) => {
  try {
    const locale = req.query.locale;
    if (!isLocale(locale))
      throw new AppError(400, 'INVALID_LANGUAGE', 'Choose a supported language.');
    const { data, error } =
      locale === 'en'
        ? { data: {}, error: null }
        : await supabase.rpc('published_localization_ui', { p_locale: locale });
    if (error && !['42P01', 'PGRST202', 'PGRST205'].includes(error.code)) throw error;
    const messages = data ?? {};
    const etag = '"' + createHash('sha256').update(JSON.stringify(messages)).digest('hex') + '"';
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=300');
    if (req.get('If-None-Match') === etag) {
      res.status(304).end();
      return;
    }
    res.json({ locale, messages });
  } catch (error) {
    next(error);
  }
});
localizationRouter.post('/content', async (req, res, next) => {
  try {
    const { locale, targets } = req.body ?? {};
    if (
      !isLocale(locale) ||
      !Array.isArray(targets) ||
      targets.length > 100 ||
      targets.some(
        (row) =>
          !row ||
          typeof row.entity !== 'string' ||
          !Object.hasOwn(FIELDS, row.entity) ||
          row.entity === 'ui' ||
          typeof row.entityId !== 'string' ||
          !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(row.entityId),
      )
    )
      throw new AppError(
        400,
        'INVALID_TRANSLATION_REQUEST',
        'Choose up to 100 valid content records.',
      );
    const { data, error } =
      locale === 'en' || !targets.length
        ? { data: [], error: null }
        : await supabase.rpc('published_localization_content', {
            p_locale: locale,
            p_targets: targets.map(({ entity, entityId }) => ({ entity, entityId })),
          });
    if (error && !['42P01', 'PGRST202', 'PGRST205'].includes(error.code)) throw error;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ locale, items: data ?? [] });
  } catch (error) {
    next(error);
  }
});
