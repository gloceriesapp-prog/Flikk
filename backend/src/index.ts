import { localizationRouter } from './localization/router.js';
import { stopPartnerOrderStreams } from './partner/orderStream.js';
import { promotionsRouter } from './promotions/router.js';
import { privacyRouter } from './customer-experience/privacy.js';
import { publicDeliveryRouter } from './media/publicDelivery.js';
import { productBrowseRouter } from './customer-experience/productBrowse.js';
import { startMonitoring } from './observability/runtime.js';
import { measureHttp } from './observability/http.js';
import { customerHistoryRouter } from './history/customerHistory.js';
import { collectionRouter } from './catalogue/collections.js';
import { liveOrdersRouter, liveTripsRouter } from './tracking/live.js';
import { riderLocationOrdersRouter, riderLocationTripsRouter } from './tracking/riderLocation.js';
import { notificationsRouter } from './notifications/router.js';
import { cartRouter } from './cart/router.js';
import { supportRouter } from './support/router.js';
import { productRequestsRouter } from './routes/productRequests.js';
import { staffSupportRouter } from './support/staffRouter.js';
import { customerRefundsRouter } from './support/refundsRouter.js';
import { randomUUID } from 'node:crypto';
import compression from 'compression';
import express from 'express';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { initSentry } from './observability/sentry.js';
import { errorHandler } from './middleware/errorHandler.js';
import { shortCache } from './middleware/shortCache.js';
import { authRouter } from './routes/auth.js';
import { zonesRouter } from './routes/zones.js';
import { categoriesRouter } from './routes/categories.js';
import { categorySectionsRouter } from './routes/categorySections.js';
import { homeTabsRouter } from './routes/homeTabs.js';
import { homeFestivalSectionRouter } from './routes/homeFestivalSection.js';
import { homeFestivalGreetingRouter } from './routes/homeFestivalGreeting.js';
import { homeSectionsRouter } from './routes/homeSections.js';
import { homeVerticalsRouter } from './routes/homeVerticals.js';
import { nammaBrandsRouter } from './routes/nammaBrands.js';
import { todayGridRouter } from './today-grid/route.js';
import { dealZoneRouter } from './deal-zone/route.js';
import { homeContentRouter } from './routes/homeContent.js';
import { homeSeasonalSectionRouter } from './routes/homeSeasonalSection.js';
import { storesRouter } from './routes/stores.js';
import { checkoutRouter } from './routes/checkout.js';
import { ordersRouter } from './routes/orders.js';
import { tripsRouter } from './routes/trips.js';
import { addressesRouter } from './routes/addresses.js';
import { partnerManagementRouter } from './routes/partnerManagement.js';
import { partnerRouter } from './routes/partner.js';
import { partnerAccountRouter } from './routes/partnerAccount.js';
import { riderRouter } from './routes/rider.js';
import { riderAccountRouter } from './routes/riderAccount.js';
import { adminRouter } from './routes/admin.js';
import { paymentsRouter } from './payments/router.js';
import { locationRouter } from './routes/location.js';
import { storeOnboardingRouter } from './routes/storeOnboarding.js';
import { riderOnboardingRouter } from './routes/riderOnboarding.js';
import { promosRouter } from './routes/promos.js';
import { reviewsRouter } from './routes/reviews.js';
import { wishlistRouter } from './routes/wishlist.js';
import { referralsRouter } from './routes/referrals.js';
import { deliverySettingsRouter } from './routes/deliverySettings.js';
import { areaUpvotesRouter } from './routes/areaUpvotes.js';
import { customerEventsRouter } from './routes/customerEvents.js';
import { appConfigRouter } from './routes/appConfig.js';
import { readPublicWelcomeOffer } from './welcome-delivery/service.js';
import { affiliatesRouter } from './routes/affiliates.js';
import { startServer, startupMessage } from './server/lifecycle.js';
import { startBackgroundServices } from './server/background.js';
import { closeDatabaseConnections } from './db/supabase.js';

import { webhookAdmission } from './security/webhookAdmission.js';
import { sendSmsHookRoute } from './auth/sendSmsHook.js';
import { testOtps } from './auth/loginOtp.js';
import { msg91Config } from './lib/msg91.js';
import { uploadBodyDeadline } from './security/bodyDeadline.js';
import { requestAdmission, concurrentAdmission } from './security/admission.js';
import { webClientIp } from './security/webClientIp.js';
import { UPLOAD_PATHS, uploadAdmission, ordinaryJson, productUploadRole } from './security/parsers.js';

initSentry('api');
const app = express();
app.disable('x-powered-by');
let shuttingDown = false;
// Set on SIGTERM before shutdown starts. Caddy health-checks /healthz every
// 2s (Caddyfile); failing it first moves new requests to the other replica
// while this one still serves normally, so a deploy never answers 503.
let draining = false;
const DRAIN_DELAY_MS = Number(process.env.DRAIN_DELAY_MS ?? 0);
if (!Number.isInteger(DRAIN_DELAY_MS) || DRAIN_DELAY_MS < 0 || DRAIN_DELAY_MS > 10_000) throw new Error('Invalid DRAIN_DELAY_MS');
app.get('/healthz', (_req, res) => {
  res.status(draining || shuttingDown ? 503 : 200).json({ ok: !(draining || shuttingDown) });
});
app.use(measureHttp);
app.use((_req, res, next) => {
  if (shuttingDown) {
    res.setHeader('Connection', 'close');
    res.status(503).json({ error: { code: 'SERVER_RESTARTING', message: 'The server is restarting. Please retry shortly.' } });
    return;
  }
  next();
});

// Smaller responses -> more requests/sec per instance under load. Safe
// everywhere — gzip is transparent to every client already talking JSON.
// Railway/Render put one load balancer in front of the app. Without trust
// proxy, req.ip is that balancer, so every client shares one OTP/SSE
// rate-limit bucket. Default to 1 hop on Railway; refuse to boot in
// production with 0 unless ALLOW_DIRECT_CLIENT_IP=true says nothing proxies.
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.RAILWAY_ENVIRONMENT ? 1 : 0));
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) throw new Error('Invalid TRUST_PROXY_HOPS');
if (proxyHops) app.set('trust proxy', proxyHops);
if (!proxyHops && process.env.NODE_ENV === 'production' && process.env.ALLOW_DIRECT_CLIENT_IP !== 'true') {
  throw new Error('TRUST_PROXY_HOPS=0 in production: req.ip would be the load balancer, so all clients share one OTP/SSE rate-limit bucket. Set TRUST_PROXY_HOPS=1 on Railway/Render, or ALLOW_DIRECT_CLIENT_IP=true if no proxy sits in front.');
}
app.use(webClientIp());
app.use(requestAdmission);
app.use(compression());

// Every request logged with method/path/status/duration — real, live
// visibility into what's actually hitting this server, not just the
// scattered console.error calls each route already had for its own
// failure paths. /health-style noise isn't filtered since there's no
// dedicated health endpoint yet (the root route below doubles as one).
// Request ID: the caller's X-Request-Id, else Cloudflare's CF-Ray, else a new
// UUID. Echoed back so an app/Sentry report can be matched to its log line.
const REQUEST_ID = /^[\w-]{8,64}$/;
app.use(pinoHttp({
  logger,
  autoLogging: { ignore: req => req.url === '/healthz' },
  genReqId: (req, res) => {
    const candidate = [req.headers['x-request-id'], req.headers['cf-ray']].find(
      (value): value is string => typeof value === 'string' && REQUEST_ID.test(value));
    const id = candidate ?? randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
}));

// Baseline security headers for a JSON API (not helmet: most of its headers
// target HTML pages this backend doesn't serve).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
});

// Only web clients (apps/partner-dashboard, apps/admin) hit CORS at all —
// the three RN apps talk to this backend natively, no browser involved.
// Reflects an allowlisted origin rather than '*' so credentials/auth
// headers stay usable and no arbitrary site can call these endpoints.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (origin && env.webDashboardOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Welcome-Device');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// /payments/webhook needs the raw body for signature verification, so it's
// mounted before the generic json() parser with its own raw-capture.
app.use(
  '/payments/webhook',
  webhookAdmission, concurrentAdmission(32), uploadBodyDeadline,
  express.json({
    verify: (req, _res, buf) => {
      (req as unknown as { rawBody: string }).rawBody = buf.toString();
    },
  }),
);
// Legacy Supabase Send SMS hook, kept so a project that still has the hook
// enabled keeps working; login no longer depends on it (auth/loginOtp.ts).
// Signed with Standard Webhooks over the raw body, so it is mounted before
// the json() parser too.
app.post('/auth/hooks/send-sms', concurrentAdmission(32), ...sendSmsHookRoute);
for (const path of UPLOAD_PATHS) {
  const [auth, ...rest] = uploadAdmission;
  app.post(path, auth!, ...(path === '/partner/product-photo' ? productUploadRole : []), ...rest);
}
app.use(ordinaryJson);

// No root route existed at all — visiting the backend's own URL in a
// browser (the natural "is it actually running?" check) just 404'd with
// no way to tell a dead server from a wrong URL/port. Plain JSON, not a
// health-check library — this only needs to answer "yes, this is Gloceries's
// backend, it's up," not report on DB/dependency health.
app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'gloceries-backend', message: 'Gloceries backend is running.' });
});

app.use('/privacy', privacyRouter);
app.use('/auth', authRouter);
app.use('/affiliate', affiliatesRouter);
app.use('/localization', localizationRouter);
// Zones change only from admin; the realtime channel invalidates this cache
// the moment one does (routes/homeContent.ts).
app.use('/zones', shortCache(60_000), zonesRouter);
// Rarely-changing, read-heavy, hit on nearly every screen load — cached for
// 30s so concurrent traffic doesn't re-query Postgres for identical data a
// few seconds apart. See shortCache.ts's own note on the Redis upgrade path.
app.use('/browse', shortCache(30000), productBrowseRouter);
app.use('/categories', shortCache(), categoriesRouter);
app.use('/category-sections', shortCache(), categorySectionsRouter);
app.use('/home-tabs', shortCache(), homeTabsRouter);
app.use('/home/festival-section', shortCache(), homeFestivalSectionRouter);
app.use('/home/festival-greeting', shortCache(), homeFestivalGreetingRouter);
app.use('/home/sections', shortCache(), homeSectionsRouter);
app.use('/home/verticals', shortCache(60_000), homeVerticalsRouter);
app.use('/home/namma-brands', shortCache(), nammaBrandsRouter);
// Personalised (Usuals/Offers): no shared response cache; availability is
// cached per store set inside today-grid/availability.ts.
app.use('/home/today-grid', todayGridRouter);
app.use('/deal-zone', shortCache(30_000), dealZoneRouter);
// The full content list (not the /events SSE stream) is cached; any
// home_content change invalidates it before clients are told to refetch.
const homeContentCache = shortCache();
app.use('/home/content', (req, res, next) => (req.path === '/' ? homeContentCache(req, res, next) : next()), homeContentRouter);
app.use('/home/seasonal-section', shortCache(), homeSeasonalSectionRouter);
app.use('/stores', shortCache(), collectionRouter, storesRouter);
app.use('/media/public', publicDeliveryRouter);
app.use('/checkout', checkoutRouter);
app.use('/support', supportRouter);
app.use('/staff-support', staffSupportRouter);
app.use('/customer-refunds', customerRefundsRouter);
app.use('/notifications', notificationsRouter);
app.use('/cart', cartRouter);
app.use('/admin/promotions', promotionsRouter);
app.use('/orders', customerHistoryRouter);
app.use('/orders', liveOrdersRouter);
app.use('/orders', riderLocationOrdersRouter);
app.use('/orders', ordersRouter);
app.use('/trips', liveTripsRouter);
app.use('/trips', riderLocationTripsRouter);
app.use('/trips', tripsRouter);
app.use('/addresses', addressesRouter);
app.use('/promos', promosRouter);
app.use('/reviews', reviewsRouter);
app.use('/wishlist', wishlistRouter);
app.use('/referrals', referralsRouter);
app.use('/delivery-settings', shortCache(5000), deliverySettingsRouter);
app.use('/app-config', shortCache(60000), appConfigRouter);
// Welcome steps and amounts for the website and logged-out screens.
app.get('/public/welcome-offer', shortCache(60_000), async (_req, res) => { res.json(await readPublicWelcomeOffer()); });
app.use('/events', customerEventsRouter);
app.use('/area-upvotes', areaUpvotesRouter);
app.use('/product-requests', productRequestsRouter);
// Mounted before partnerRouter — its two routes (/store-application,
// /store-photo) must be reachable without partnerRouter's router-wide
// requireRole('store_owner')/requireApproved gate (see that file's own
// note on why). Express falls through to partnerRouter for any /partner/*
// path this router doesn't itself define.
// Account deletion must work for pending and suspended store owners too, so
// it sits ahead of both (routes/partnerAccount.ts).
app.use('/partner/account', partnerAccountRouter);
app.use('/partner', storeOnboardingRouter);
app.use('/partner', partnerRouter);
app.use('/partner', partnerManagementRouter);
// Mounted before riderRouter for the same reason storeOnboardingRouter is
// mounted before partnerRouter above: riderRouter applies a router-wide
// requireRole('rider')/requireApproved gate, which a brand-new applicant
// (still role='customer') can never satisfy. The onboarding routes
// (/application, /draft, /document-photo) each guard with requireAuth only
// and must be reachable first; Express falls through to the gated
// riderRouter for any /rider/* path this router doesn't itself define.
// Account deletion must work for pending and suspended riders too, so it
// sits ahead of riderRouter's approved/active gate (routes/riderAccount.ts).
app.use('/rider/account', riderAccountRouter);
app.use('/rider', riderOnboardingRouter);
app.use('/rider', riderRouter);
app.use('/admin', adminRouter);
app.use('/payments', paymentsRouter);
app.use('/location', locationRouter);

app.use(errorHandler);

try {
  const runtime = await startServer(app, env.port, startBackgroundServices);
  let stopMonitoring: () => Promise<void>;
  try { stopMonitoring = await startMonitoring('api',() => !shuttingDown); }
  catch (error) { await runtime.stop(); throw error; }
  logger.info({ port: env.port, pid: process.pid }, 'Gloceries backend listening');
  // Login OTP: this backend sends (MSG91) and checks the code itself, then
  // gets the session from Supabase (auth/loginOtp.ts). Same path locally and
  // on Railway, against local or hosted Supabase.
  const msg91 = msg91Config();
  const msg91Ready = !!(msg91.authKey && msg91.templateId);
  logger.info({ msg91Configured: msg91Ready, testNumbers: testOtps().size },
    msg91Ready
      ? 'Login OTP: codes are sent by this backend through MSG91'
      : process.env.NODE_ENV === 'production'
        ? 'Login OTP: MSG91_AUTH_KEY / MSG91_OTP_TEMPLATE_ID missing, real numbers cannot log in'
        : 'Login OTP: no MSG91 keys, so each code is printed in this log instead of sent')
  let stopping = false;
  const stop = (signal: string) => {
    shuttingDown = true;
    logger.info({ signal }, 'Backend shutting down');
    const deadline = setTimeout(() => {
      logger.error('Shutdown exceeded 15 seconds; durable jobs will recover on restart');
      runtime.server.closeAllConnections();
      process.exit(1);
    }, 15000);
    void Promise.all([stopPartnerOrderStreams(),runtime.stop(),stopMonitoring()]).then(closeDatabaseConnections).catch(err => {
      logger.error({ err }, 'Backend shutdown failed');
      process.exitCode = 1;
    }).finally(() => clearTimeout(deadline));
  };
  const shutdown = (signal: string, drainMs = DRAIN_DELAY_MS) => {
    if (stopping) return;
    stopping = true;
    draining = true;
    if (drainMs > 0) logger.info({ signal, drainMs }, 'Backend draining before shutdown');
    setTimeout(() => stop(signal), drainMs);
  };
  runtime.server.on('error', error => {
    logger.error({ err: error }, 'HTTP server error');
    process.exitCode = 1;
    shutdown('server-error', 0);
  });
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
} catch (error) {
  logger.error(startupMessage(error, env.port));
  await closeDatabaseConnections();
  process.exitCode = 1;
}
