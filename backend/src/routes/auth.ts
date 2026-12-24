import { resolveStoreAccess } from '../stores/access.js';
import { authBudget } from '../customer-experience/authBudget.js';
import { attributeAffiliateSignup } from '../lib/affiliates.js';
// Shared across all 4 apps. Source: specs/00-foundation/auth-and-roles.md
import { Router, type RequestHandler } from 'express';
import { supabase, supabaseAuth } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { normalizePhone, phoneVariants } from '../lib/phone.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { customerOnboarding, updateCustomerOnboarding } from '../auth/customerOnboarding.js';
import { partnerSuspension } from '../auth/partnerSuspension.js';
import { CODE_TTL_MINUTES, checkLoginOtp, consumeLoginOtp, isPhoneBanned, requestLoginOtp, sessionForVerifiedPhone, testOtps } from '../auth/loginOtp.js';

export const authRouter = Router();

// One phone number, one app. Each app sends `app` on /otp/request + /otp/verify;
// account_type (migration 20261011000000) pins a number to the first app it
// signed in through and this rejects any later sign-in through a different app.
// role is NOT touched here — it still only flips at admin approval; account_type
// is the permanent identity, so a pending rider (role still 'customer') can no
// longer also sign into the customer/partner app. LOGIN_TEST_OTPS numbers skip
// the pin so one number can test every app; admin can change account_type.
type AppKind = 'customer' | 'rider' | 'partner' | 'partner_dashboard';
type AccountType = 'customer' | 'rider' | 'store_owner';
const APP_TO_ACCOUNT_TYPE: Record<AppKind, AccountType> = { customer: 'customer', rider: 'rider', partner: 'store_owner', partner_dashboard: 'store_owner' };
const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = { customer: 'Customer', rider: 'Rider', store_owner: 'Partner' };
const wantedAccountType = (app: unknown): AccountType | undefined =>
  typeof app === 'string' && app in APP_TO_ACCOUNT_TYPE ? APP_TO_ACCOUNT_TYPE[app as AppKind] : undefined;
const wrongAppError = (registered: AccountType) =>
  new AppError(403, 'ACCOUNT_WRONG_APP',
    `This number is registered as a Gloceries ${ACCOUNT_TYPE_LABEL[registered]} account. Please use the ${ACCOUNT_TYPE_LABEL[registered]} app, or sign in with a different number.`);

// Reads the pinned account_type of an existing number (null if the number has
// never signed in). Exempts LOGIN_TEST_OTPS numbers from the pin entirely.
async function pinnedAccountType(canonical: string): Promise<AccountType | null> {
  const { data } = await supabase.from('users').select('account_type').in('phone', phoneVariants(canonical)).limit(1).maybeSingle();
  return (data?.account_type as AccountType | undefined) ?? null;
}

// Dashboard is sign-in only. An application/account_type pin is not a partner role.
const partnerDashboardDenied = () => new AppError(403, 'PARTNER_LOGIN_REQUIRED', 'Sign in with a registered partner phone number.');
async function requireDashboardPartner(canonical: string): Promise<string> {
  const { data, error } = await supabase.from('users').select('id, role')
    .in('phone', phoneVariants(canonical)).maybeSingle();
  if (error) throw new AppError(503, 'PARTNER_LOGIN_UNAVAILABLE', 'Could not check your partner account. Please try again.');
  if (!data || data.role !== 'store_owner') throw partnerDashboardDenied();
  return data.id;
}

// Supabase Auth refuses a banned user (admin customer Block → ban_duration)
// with code 'user_banned'. Say so plainly instead of "invalid code".
const isBanned = (error: unknown) => (error as { code?: string } | null)?.code === 'user_banned';
const accountBlocked = () => new AppError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked. Contact Gloceries support.');

const requestOtpHandler: RequestHandler = async (req, res, next) => {
  try {
    const { phone, app } = req.body as { phone?: string; app?: string };
    const canonical = normalizePhone(phone); // +91… — throws on a bad number
    if (app === 'partner_dashboard') await requireDashboardPartner(canonical);
    if (await isPhoneBanned(canonical)) throw accountBlocked();
    // Reject a cross-app number before spending an SMS. A brand-new number has
    // no pin yet and claims it at verify. Test numbers skip the pin.
    const want = wantedAccountType(app);
    if (want && !testOtps().has(canonical)) {
      const pinned = await pinnedAccountType(canonical);
      if (pinned && pinned !== want) throw wrongAppError(pinned);
    }
    // The backend sends and checks the code itself (auth/loginOtp.ts); a
    // failed send is logged there with MSG91's reason.
    await requestLoginOtp(canonical);
    res.status(200).json({ ok: true, expires_in_minutes: CODE_TTL_MINUTES });
  } catch (err) {
    next(err);
  }
};

// Fixed server-side context: a caller cannot turn dashboard sign-in into signup.
function dashboardOnly(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    req.body = { ...req.body, app: 'partner_dashboard' };
    return handler(req, res, next);
  };
}
authRouter.post('/otp/request', authBudget('send'), requestOtpHandler);
authRouter.post('/partner-dashboard/otp/request', authBudget('send'), dashboardOnly(requestOtpHandler));

// Retained for existing dashboard clients; the send/verify routes also enforce
// the role themselves, so skipping this preflight cannot bypass the restriction.
authRouter.post('/otp/partner-check', authBudget('partner-check'), async (req, res, next) => {
  try {
    await requireDashboardPartner(normalizePhone(req.body?.phone));
    res.json({ registered: true });
  } catch (err) { next(err); }
});

const verifyOtpHandler: RequestHandler = async (req, res, next) => {
  try {
    const { phone, code, app, affiliateCode, affiliateSource } = req.body as { phone?: string; code?: string; app?: string; affiliateCode?: unknown; affiliateSource?: unknown };
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new AppError(400, 'INVALID_OTP', 'phone and code are required.');
    const canonical = normalizePhone(phone);
    if (!(await checkLoginOtp(canonical, code))) throw new AppError(401, 'OTP_INVALID', 'Invalid or expired code.');
    const dashboardPartnerId = app === 'partner_dashboard' ? await requireDashboardPartner(canonical) : null;

    // One phone, one app: reject a number pinned to a DIFFERENT app before we
    // mint a session for it. A brand-new number has no pin and claims it on
    // creation below. Test numbers are exempt (testOtps only consulted when an
    // app pin is actually requested).
    const want = wantedAccountType(app);
    if (want && !testOtps().has(canonical)) {
      const pinned = await pinnedAccountType(canonical);
      if (pinned && pinned !== want) throw wrongAppError(pinned);
    }

    const { data, error } = await sessionForVerifiedPhone(canonical);
    if (isBanned(error)) throw accountBlocked();
    if (error || !data.session) throw new AppError(500, 'SIGN_IN_FAILED', 'We couldn’t sign you in. Please try again.');
    const userId = data.session.user.id;
    if (dashboardPartnerId && dashboardPartnerId !== userId) throw partnerDashboardDenied();
    // Same lazy-provisioning as requireAuth (see that file's own note) —
    // verify is the very first authenticated call for a brand-new phone
    // number, so no public.users row exists yet either. A new row claims its
    // account_type pin from the app it signed in through (default customer).
    let { data: userRow } = await supabase.from('users').select('is_approved, role, account_type').eq('id', userId).single();
    if (!userRow && app === 'partner_dashboard') throw partnerDashboardDenied();
    if (!userRow) {
      const { data: created } = await supabase
        .from('users')
        .insert({ id: userId, phone: canonical, role: 'customer', account_type: want ?? 'customer' })
        .select('is_approved, role, account_type')
        .single();
      userRow = created;
      // A brand-new customer may have come from an affiliate link; never blocks sign-in.
      if (created && (want ?? 'customer') === 'customer') await attributeAffiliateSignup(userId, canonical, { code: affiliateCode, source: affiliateSource });
    }
    if (app === 'partner_dashboard' && userRow?.role !== 'store_owner') throw partnerDashboardDenied();
    // Failed sign-in/role checks leave the code available for a valid retry.
    await consumeLoginOtp(canonical);
    const { count } = await supabase.from('stores').select('id', { count: 'exact', head: true }).eq('owner_user_id', userId);
    // A real `stores` row only ever exists post-approval now (see
    // storeOnboarding.ts's own note) — a returning applicant with no store
    // yet still needs to know "you already submitted, don't restart the
    // wizard" vs. "you never finished it," which has_store alone can't
    // tell apart anymore.
    const { data: draft } = await supabase
      .from('store_onboarding_drafts')
      .select('submitted_at')
      .eq('user_id', userId)
      .maybeSingle();

    res.status(200).json({
      access_token: data.session.access_token,
      // Supabase's own access tokens are short-lived (1hr default) — see
      // POST /refresh below. Without shipping this too, every session
      // would silently die the moment its access token expired: the next
      // authenticated call 401s, and every app's own RootNavigator (its
      // "a real 401 means log out" effect) reads that as a genuinely
      // invalid session and clears it, even though the person never asked
      // to log out. That's the exact "logs out on its own" bug this fixes.
      refresh_token: data.session.refresh_token,
      is_approved: userRow?.is_approved ?? false,
      has_store: (count ?? 0) > 0 || (userRow?.role === 'store_owner' && !!(await resolveStoreAccess(userId))),
      application_submitted: !!draft?.submitted_at,
      // One phone number, one role — real across all 4 apps since they
      // share this one users table (specs/00-foundation/auth-and-roles.md).
      // Every app's own OTP screen uses this to reject a number that's
      // already committed to a DIFFERENT role with a clear, honest message
      // instead of letting it into a broken half-working session — see
      // each app's own isRoleAllowedForThisApp check next to its
      // handleVerify. Never mutated here: role only ever changes via a
      // real admin approval (apps/admin's own approve routes), same as
      // before this field was ever surfaced.
      role: userRow?.role ?? 'customer',
      // The permanent one-app pin (migration 20261011000000). Each app also
      // checks this for a clean message, but the server reject above is
      // authoritative.
      account_type: userRow?.account_type ?? 'customer',
    });
  } catch (err) {
    next(err);
  }
};

authRouter.post('/otp/verify', authBudget('verify'), verifyOtpHandler);
authRouter.post('/partner-dashboard/otp/verify', authBudget('verify'), dashboardOnly(verifyOtpHandler));

// Only a verified, signed-in customer can read or advance their own setup.
// A server-created row, not a client flag or name heuristic, marks new users.
authRouter.get('/customer-onboarding', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try { res.json(await customerOnboarding(req.user!.id)); } catch (error) { next(error); }
});
authRouter.patch('/customer-onboarding', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try { res.json(await updateCustomerOnboarding(req.user!.id, req.body)); } catch (error) { next(error); }
});

// Exchanges a still-valid refresh token for a new access/refresh pair —
// called by an app's own api client the moment any authenticated request
// comes back 401 (see @gloceries/shared's createApiClient own `refresh`
// option), transparently, before ever treating that 401 as a real
// logged-out session. No requireAuth — the refresh token itself is the
// credential here, there's no access token left to check by the time this
// is needed.
authRouter.post('/refresh', authBudget('refresh'), async (req, res, next) => {
  try {
    const { refresh_token } = req.body as { refresh_token?: string };
    if (typeof refresh_token !== 'string' || !refresh_token.trim()) throw new AppError(400, 'MISSING_REFRESH_TOKEN', 'refresh_token is required.');

    const { data, error } = await supabaseAuth.auth.refreshSession({ refresh_token });
    if (isBanned(error)) throw accountBlocked();
    if (error) {
      // A provider outage or rate limit is retryable. Reporting it as 401
      // would make mobile clients delete an otherwise valid saved session.
      const invalidCodes = new Set(['refresh_token_not_found', 'refresh_token_already_used',
        'session_not_found', 'session_expired', 'user_not_found', 'invalid_credentials']);
      if (error.code && invalidCodes.has(error.code)) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session could not be refreshed.');
      }
      throw new AppError(error.status === 429 ? 429 : 503, 'REFRESH_UNAVAILABLE', 'Could not refresh your session. Please try again.');
    }
    if (!data.session) throw new AppError(503, 'REFRESH_UNAVAILABLE', 'Could not refresh your session. Please try again.');

    res.status(200).json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  } catch (err) {
    next(err);
  }
});

// Polled by WaitingApprovalScreen and re-checked once after RootNavigator
// hydrates a persisted session (see that app's own notes) — has_store /
// is_approved aren't in the JWT, only derivable by asking the DB directly.
// phone/name ride along too — the customer app's own ProfileScreen needs
// them and they're already real columns on users, not fetched separately.
authRouter.get('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { count, error } = await supabase
      .from('stores')
      .select('id', { count: 'exact', head: true })
      .eq('owner_user_id', req.user!.id);
    if (error) throw error;

    let userRes = await supabase
      .from('users')
      .select('phone, name, email, birthday, gender, is_rejected, created_at')
      .eq('id', req.user!.id)
      .single();
    // Graceful fallback while rolling out migration 20261222160000.
    if (userRes.error && ['42703', 'PGRST204'].includes(userRes.error.code ?? '')) {
      const legacy = await supabase
        .from('users')
        .select('phone, name, is_rejected, created_at')
        .eq('id', req.user!.id)
        .single();
      userRes = legacy.error
        ? (legacy as typeof userRes)
        : { ...legacy, data: { ...legacy.data, email: null, birthday: null, gender: null } };
    }
    const { data: user, error: userError } = userRes;
    if (userError) throw userError;

    const { data: draft } = await supabase
      .from('store_onboarding_drafts')
      .select('submitted_at, rejection_reason')
      .eq('user_id', req.user!.id)
      .maybeSingle();

    // Rider onboarding now follows the exact same real pattern store
    // onboarding does (migrations/042_rider_onboarding.sql's own note) —
    // role only ever flips to 'rider' at admin approval, so
    // has_rider_profile/rider_application_submitted are the same real
    // "applied but not yet a real riders row" signal has_store/
    // application_submitted already are for stores.
    const [{ count: riderCount }, { data: riderDraft }, { data: riderPayout }] = await Promise.all([
      supabase.from('riders').select('id', { count: 'exact', head: true }).eq('user_id', req.user!.id),
      supabase.from('rider_onboarding_drafts').select('submitted_at, rejection_reason').eq('user_id', req.user!.id).maybeSingle(),
      // Post-approval payout gate — apps/rider's RootNavigator drops a
      // just-approved rider onto BankDetailsScreen (the "You're approved!
      // One last thing" step) until this is set, then straight to Home.
      // payout_method is set for EITHER destination (bank_account or upi),
      // so a null means "approved but hasn't added any payout method yet".
      supabase.from('riders').select('payout_method, is_active, suspended_reason').eq('user_id', req.user!.id).maybeSingle(),
    ]);

    // A user only ever has one real application in flight (store OR
    // rider — the one-phone-one-role rule), so whichever draft actually
    // has a submission is the one whose rejection state is real.
    const activeDraft = draft?.submitted_at ? draft : riderDraft?.submitted_at ? riderDraft : null;
    // Admin partner-account suspension (migration 114). The partner app and
    // dashboard show a blocking "account suspended" screen on this; every
    // partner API route refuses with 403 PARTNER_SUSPENDED meanwhile.
    const partner = req.user!.role === 'store_owner' ? await partnerSuspension(req.user!.id) : null;

    res.json({
      // Already resolved by requireAuth's own users.role lookup — no extra
      // query. apps/rider's own RootNavigator needs this alongside
      // is_approved: a rider account has no onboarding wizard the way a
      // store owner does, so "is this phone number even registered as a
      // rider yet" is a real, distinct state from "registered but pending
      // approval" that only this field can tell apart.
      role: req.user!.role,
      customer_onboarding_supported: req.user!.role === 'customer',
      is_approved: req.user!.isApproved,
      has_store: (count ?? 0) > 0 || (req.user!.role === 'store_owner' && !!(await resolveStoreAccess(req.user!.id))),
      application_submitted: !!draft?.submitted_at,
      has_rider_profile: (riderCount ?? 0) > 0,
      rider_application_submitted: !!riderDraft?.submitted_at,
      rider_payout_configured: !!riderPayout?.payout_method,
      // Admin suspension (riders.is_active=false, admin Riders page). The
      // rider app shows a blocking "account suspended" screen on this.
      rider_suspended: riderPayout ? riderPayout.is_active === false : false,
      rider_suspended_reason: riderPayout?.is_active === false ? (riderPayout.suspended_reason ?? null) : null,
      partner_suspended: partner?.suspended === true,
      partner_suspended_reason: partner?.suspended ? partner.reason : null,
      // Only a real, current rejection — a fresh resubmission's own PATCH
      // /store-draft (or /rider-draft) doesn't clear is_rejected on the
      // user row by itself, so this also requires a submitted application
      // still be on file; without that a rejected-then-resubmitted
      // applicant would keep seeing the old rejected state even after
      // fixing and resubmitting.
      is_rejected: !!user.is_rejected && !!activeDraft,
      rejection_reason: activeDraft?.rejection_reason ?? null,
      phone: user.phone,
      name: user.name,
      email: user.email ?? null,
      birthday: user.birthday ?? null,
      gender: user.gender ?? null,
      // Real users.created_at — PurchaseScreen's order-time filter builds
      // its year list (2024, 2023, ...) down to whichever year this
      // account actually started in, not a hardcoded lookback window.
      created_at: user.created_at,
    });
  } catch (err) {
    next(err);
  }
});

const ALLOWED_PROFILE_FIELDS = new Set(['name', 'email', 'birthday', 'gender']);
const ALLOWED_GENDERS = new Set(['Female', 'Male', 'Non-binary', 'Prefer not to say']);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoBirthday(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const now = new Date();
  if (year < 1900 || year > now.getUTCFullYear()) return false;
  if (month < 1 || month > 12) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  return date.getTime() <= now.getTime();
}

// Editable customer profile fields. Phone, role, and approval flags stay
// server-owned and are rejected before any database write.
authRouter.patch('/me', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new AppError(400, 'INVALID_PROFILE_FIELDS', 'Invalid profile update payload.');
    }
    const keys = Object.keys(body);
    if (keys.length === 0 || keys.some(key => !ALLOWED_PROFILE_FIELDS.has(key))) {
      throw new AppError(400, 'INVALID_PROFILE_FIELDS', 'Only name, email, birthday, and gender can be updated.');
    }

    const update: Record<string, string | null> = {};
    if ('name' in body) {
      if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100) {
        throw new AppError(400, 'INVALID_NAME', 'Enter a name of 1–100 characters.');
      }
      update.name = body.name.trim();
    }
    if ('email' in body) {
      if (body.email === null || (typeof body.email === 'string' && !body.email.trim())) {
        update.email = null;
      } else if (typeof body.email === 'string' && body.email.trim().length <= 254 && EMAIL_RE.test(body.email.trim())) {
        update.email = body.email.trim().toLowerCase();
      } else {
        throw new AppError(400, 'INVALID_EMAIL', 'Enter a valid email address, or leave it blank.');
      }
    }
    if ('birthday' in body) {
      if (body.birthday === null || (typeof body.birthday === 'string' && !body.birthday.trim())) {
        update.birthday = null;
      } else if (typeof body.birthday === 'string' && isValidIsoBirthday(body.birthday.trim())) {
        update.birthday = body.birthday.trim();
      } else {
        throw new AppError(400, 'INVALID_BIRTHDAY', 'Enter a valid birthdate in YYYY-MM-DD format.');
      }
    }
    if ('gender' in body) {
      if (body.gender === null || (typeof body.gender === 'string' && !body.gender.trim())) {
        update.gender = null;
      } else if (typeof body.gender === 'string' && ALLOWED_GENDERS.has(body.gender.trim())) {
        update.gender = body.gender.trim();
      } else {
        throw new AppError(400, 'INVALID_GENDER', 'Choose a valid gender option.');
      }
    }

    const { data, error } = await supabase.from('users')
      .update(update).eq('id', req.user!.id).select('name, email, birthday, gender').single();
    if (error && ['42703', 'PGRST204'].includes(error.code ?? '')) {
      throw new AppError(503, 'PROFILE_SCHEMA_PENDING', 'Profile details migration has not been applied yet.');
    }
    if (error) throw error;
    res.json({
      name: data.name,
      email: data.email ?? null,
      birthday: data.birthday ?? null,
      gender: data.gender ?? null,
    });
  } catch (err) {
    next(err);
  }
});

// Registers this session's Expo push token — called once after login (and
// again whenever Expo rotates the token) by every app, not just partner.
// requireAuth only, deliberately not requireApproved: a store owner still
// pending approval needs their token saved now so admin's approve action
// (apps/admin/src/app/api/approvals/*) can actually reach their phone the
// moment they're approved, not only after.
authRouter.post('/push-token', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (req.user!.role === 'customer') throw new AppError(400, 'USE_DEVICE_REGISTRATION', 'Use account-owned notification device registration.');
    const { token, rings } = req.body as { token?: string; rings?: unknown };
    if (!token) throw new AppError(400, 'MISSING_TOKEN', 'token is required.');

    // One device token belongs to one account. A shared phone (riders
    // swapping shifts, a family store phone) would otherwise keep pushing the
    // previous account's offers to whoever signs in next, even when that
    // account's logout never reached us (offline, app killed).
    const { error: releaseError } = await supabase.from('users').update({ expo_push_token: null, push_rings: false })
      .eq('expo_push_token', token).neq('id', req.user!.id);
    if (releaseError) throw releaseError;
    // rings: a partner build that loops an alarm for new orders
    // (notifications/merchantOrders.ts sends it data-only pushes).
    const { error } = await supabase.from('users').update({ expo_push_token: token, push_rings: rings === true }).eq('id', req.user!.id);
    if (error) throw error;

    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Sign-out: stop pushes to this device for this account. Idempotent.
authRouter.delete('/push-token', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    if (req.user!.role === 'customer') throw new AppError(400, 'USE_DEVICE_REGISTRATION', 'Use account-owned notification device registration.');
    const token = (req.body as { token?: unknown } | undefined)?.token;
    if (token !== undefined && (typeof token !== 'string' || !token || token.length > 512)) {
      throw new AppError(400, 'INVALID_TOKEN', 'Invalid notification token.');
    }
    // Older clients omit token. New clients only remove their own device,
    // preserving a replacement registered from another phone meanwhile.
    let removal = supabase.from('users').update({ expo_push_token: null }).eq('id', req.user!.id);
    if (typeof token === 'string') removal = removal.eq('expo_push_token', token);
    const { error } = await removal;
    if (error) throw error;
    res.status(200).json({ ok: true });
  } catch (err) {
    next(err);
  }
});
