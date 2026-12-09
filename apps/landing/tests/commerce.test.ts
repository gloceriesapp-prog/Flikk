import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST, GET, DELETE } from '../src/app/api/commerce/[...path]/route';
import { allowedRoute } from '../src/features/commerce/server/policy';
import { lineKey, restoreCart, changeQuantity, checkoutItems } from '../src/features/commerce/cart';
import type { CartLine } from '../src/features/commerce/types';
const id = '00000000-0000-4000-8000-000000000001';
const line: CartLine = {
  key: '',
  product_id: id,
  store_id: id,
  variant_id: null,
  name: 'Example',
  image: null,
  unit: '1 kg',
  quantity: 1,
  price: 50,
};
line.key = lineKey(line);
const origin = 'http://localhost:3030';
function request(path: string, body: unknown = {}, headers: Record<string, string> = {}) {
  return new NextRequest(`${origin}/api/commerce/${path}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}
const context = (path: string) => ({ params: Promise.resolve({ path: path.split('/') }) });
test('cart identities keep chicken cuts, flavours and packs separate', () => {
  assert.notEqual(lineKey({ ...line, cut_size: 'small' }), lineKey({ ...line, cut_size: 'large' }));
  assert.notEqual(lineKey({ ...line, option_id: id }), lineKey(line));
  const cart = changeQuantity([], line, 1);
  assert.equal(cart[0].quantity, 1);
  assert.equal(changeQuantity(cart, line, -1).length, 0);
  assert.equal(changeQuantity([{ ...line, quantity: 999 }], line, 1)[0].quantity, 999);
  assert.deepEqual(checkoutItems([line]), [{ product_id: id, variant_id: null, quantity: 1 }]);
});
test('corrupt and invalid persisted carts do not crash or create invalid quantities', () => {
  assert.deepEqual(restoreCart('broken'), []);
  assert.deepEqual(restoreCart(JSON.stringify([{ ...line, quantity: -1 }])), []);
  assert.deepEqual(restoreCart(JSON.stringify([line, line])), [line]);
});
test('gateway does not expose arbitrary endpoints or refund/admin mutations', () => {
  for (const path of [
    'admin/users',
    'payments/refund',
    'auth/refresh',
    'partner/orders',
    '../admin',
  ])
    assert.equal(allowedRoute(path, 'POST'), false);
  assert.equal(allowedRoute('payments/verify', 'POST'), true);
  assert.equal(allowedRoute('orders', 'DELETE'), false);
});
test('cross-origin mutations are rejected before making upstream requests', async () => {
  const response = await POST(
    request('orders', {}, { origin: 'https://attacker.test' }),
    context('orders'),
  );
  assert.equal(response.status, 403);
});
test('private requests require a cookie session and are never cached', async () => {
  const response = await GET(new NextRequest(`${origin}/api/commerce/orders`), context('orders'));
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});
test('OTP always pins customer account and keeps credentials out of JSON', async () => {
  const original = globalThis.fetch;
  process.env.COMMERCE_API_URL = 'https://api.example.test';
  let received: Record<string, unknown> | null = null;
  globalThis.fetch = async (_url, options) => {
    received = JSON.parse(String(options?.body));
    return Response.json({
      role: 'customer',
      account_type: 'customer',
      access_token: 'fixture-access',
      refresh_token: 'fixture-refresh',
    });
  };
  try {
    const response = await POST(
      request('auth/otp/verify', { app: 'admin', phone: '0000000000', code: '000000' }),
      context('auth/otp/verify'),
    );
    assert.equal(response.status, 200);
    assert.equal(received!.app, 'customer');
    assert.deepEqual(await response.json(), { ok: true });
    const cookie = response.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=lax/i);
    assert.match(cookie, /Path=\/api\/commerce/);
  } finally {
    globalThis.fetch = original;
    delete process.env.COMMERCE_API_URL;
  }
});
test('non-customer sessions never get stored', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({
      role: 'store_owner',
      account_type: 'store_owner',
      access_token: 'fixture-access',
      refresh_token: 'fixture-refresh',
    });
  try {
    const response = await POST(request('auth/otp/verify', {}), context('auth/otp/verify'));
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('set-cookie'), null);
  } finally {
    globalThis.fetch = original;
  }
});
test('upstream outages return a retryable error without leaking diagnostics', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('private-provider-value');
  };
  try {
    const response = await POST(request('auth/otp/request', {}), context('auth/otp/request'));
    assert.equal(response.status, 503);
    assert.doesNotMatch(JSON.stringify(await response.json()), /private-provider-value/);
  } finally {
    globalThis.fetch = original;
  }
});
test('logout clears both cookies', async () => {
  const response = await DELETE(
    new NextRequest(`${origin}/api/commerce/session`, { method: 'DELETE', headers: { origin } }),
    context('session'),
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie')!, /Max-Age=0/);
});
test('oversized JSON is rejected before any upstream operation', async () => {
  const response = await POST(
    request('auth/otp/request', { padding: 'x'.repeat(65000) }),
    context('auth/otp/request'),
  );
  assert.equal(response.status, 413);
});
test('same-session concurrent 401s share one refresh and return renewed secure cookies', async () => {
  const original = globalThis.fetch;
  let refreshCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/auth/refresh')) {
      refreshCalls++;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return Response.json({ access_token: 'fixture-renewed', refresh_token: 'fixture-next' });
    }
    const headers = options?.headers as Record<string, string>;
    return headers.Authorization === 'Bearer fixture-renewed'
      ? Response.json({ phone: '0000000000' })
      : Response.json({ error: 'expired' }, { status: 401 });
  };
  try {
    const req = () =>
      new NextRequest(`${origin}/api/commerce/auth/me`, {
        headers: {
          cookie: 'gloceries_web_access=fixture-old; gloceries_web_refresh=fixture-concurrent',
        },
      });
    const [a, b] = await Promise.all([
      GET(req(), context('auth/me')),
      GET(req(), context('auth/me')),
    ]);
    assert.equal(refreshCalls, 1);
    assert.equal(a.status, 200);
    assert.equal(b.status, 200);
    assert.match(a.headers.get('set-cookie')!, /fixture-renewed/);
  } finally {
    globalThis.fetch = original;
  }
});
test('provider amounts and checkout callbacks go through the customer API without browser confirmation shortcuts', async () => {
  const original = globalThis.fetch;
  let target = '',
    sent: unknown = null;
  globalThis.fetch = async (url, options) => {
    target = String(url);
    sent = JSON.parse(String(options?.body));
    return Response.json({ ok: false });
  };
  try {
    const req = request(
      'payments/verify',
      {
        orderId: id,
        razorpay_payment_id: 'pay_fixture',
        razorpay_order_id: 'order_fixture',
        razorpay_signature: 'fixture-signature',
      },
      { cookie: 'gloceries_web_access=fixture-access' },
    );
    const response = await POST(req, context('payments/verify'));
    assert.ok(target.endsWith('/payments/verify'));
    assert.deepEqual(sent, {
      orderId: id,
      razorpay_payment_id: 'pay_fixture',
      razorpay_order_id: 'order_fixture',
      razorpay_signature: 'fixture-signature',
    });
    assert.deepEqual(await response.json(), { ok: false });
  } finally {
    globalThis.fetch = original;
  }
});

test('older deployed APIs still provide a scoped catalogue and continue through category pages',async()=>{
 const {compatibleCatalogue}=await import('../src/features/commerce/server/catalogueCompatibility');
 const original=globalThis.fetch;const seen:string[]=[];
 globalThis.fetch=async(input)=>{const url=new URL(String(input));seen.push(url.pathname);if(url.pathname==='/categories')return Response.json([{id:'first'},{id:'second'}]);if(url.pathname==='/stores/products/catalog')return Response.json([{id:'preview'}]);assert.equal(url.searchParams.get('lat'),'13.34');assert.equal(url.searchParams.get('lng'),'74.75');return Response.json({products:url.searchParams.get('category')==='second'?[{id:'another'}]:[],nextCursor:null});};
 try{const first=await compatibleCatalogue('https://api.example.test',new URLSearchParams({lat:'13.34',lng:'74.75'}));assert.equal(first.products.length,1);assert.ok(first.nextCursor);const next=await compatibleCatalogue('https://api.example.test',new URLSearchParams({lat:'13.34',lng:'74.75',after:first.nextCursor!}));assert.deepEqual(next.products,[{id:'another'}]);assert.equal(next.nextCursor,null);assert.equal(seen.filter(path=>path==='/browse/category').length,2);}finally{globalThis.fetch=original;}
});
test('compatibility catalogue rejects a cursor from another delivery location',async()=>{
 const {compatibleCatalogue}=await import('../src/features/commerce/server/catalogueCompatibility');const original=globalThis.fetch;
 globalThis.fetch=async(input)=>Response.json(String(input).endsWith('/categories')?[{id:'first'}]:[]);
 try{const first=await compatibleCatalogue('https://api.example.test',new URLSearchParams({lat:'13.34',lng:'74.75'}));await assert.rejects(()=>compatibleCatalogue('https://api.example.test',new URLSearchParams({lat:'12',lng:'74.75',after:first.nextCursor!})),/Refresh/);}finally{globalThis.fetch=original;}
});
