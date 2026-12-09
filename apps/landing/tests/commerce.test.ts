import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NextRequest} from 'next/server';
import {POST,GET,DELETE} from '../src/app/api/commerce/[...path]/route';
import {allowedRoute} from '../src/features/commerce/server/policy';
import {lineKey,restoreCart,changeQuantity,checkoutItems} from '../src/features/commerce/cart';
import type {CartLine} from '../src/features/commerce/types';
const id='00000000-0000-4000-8000-000000000001';
const line:CartLine={key:'',product_id:id,store_id:id,variant_id:null,name:'Example',image:null,unit:'1 kg',quantity:1,price:50};line.key=lineKey(line);
const origin='http://localhost:3030';
function request(path:string,body:unknown={},headers:Record<string,string>={}){return new NextRequest(`${origin}/api/commerce/${path}`,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)});}
const context=(path:string)=>({params:Promise.resolve({path:path.split('/')})});
test('cart identities keep chicken cuts, flavours and packs separate',()=>{
 assert.notEqual(lineKey({...line,cut_size:'small'}),lineKey({...line,cut_size:'large'}));
 assert.notEqual(lineKey({...line,option_id:id}),lineKey(line));
 const cart=changeQuantity([],line,1);assert.equal(cart[0].quantity,1);assert.equal(changeQuantity(cart,line,-1).length,0);assert.equal(changeQuantity([{...line,quantity:999}],line,1)[0].quantity,999);
 assert.deepEqual(checkoutItems([line]),[{product_id:id,variant_id:null,quantity:1}]);
});
test('corrupt and invalid persisted carts do not crash or create invalid quantities',()=>{
 assert.deepEqual(restoreCart('broken'),[]);assert.deepEqual(restoreCart(JSON.stringify([{...line,quantity:-1}])),[]);assert.deepEqual(restoreCart(JSON.stringify([line,line])),[line]);
});
test('gateway does not expose arbitrary endpoints or refund/admin mutations',()=>{
 for(const path of ['admin/users','payments/refund','auth/refresh','partner/orders','../admin'])assert.equal(allowedRoute(path,'POST'),false);
 assert.equal(allowedRoute('payments/verify','POST'),true);assert.equal(allowedRoute('orders','DELETE'),false);
});
test('cross-origin mutations are rejected before making upstream requests',async()=>{
 const response=await POST(request('orders',{}, {origin:'https://attacker.test'}),context('orders'));assert.equal(response.status,403);
});
test('private requests require a cookie session and are never cached',async()=>{
 const response=await GET(new NextRequest(`${origin}/api/commerce/orders`),context('orders'));assert.equal(response.status,401);assert.equal(response.headers.get('cache-control'),'no-store');
});
test('OTP always pins customer account and keeps credentials out of JSON',async()=>{
 const original=globalThis.fetch;process.env.COMMERCE_API_URL='https://api.example.test';let received:Record<string,unknown>|null=null;
 globalThis.fetch=async(_url,options)=>{received=JSON.parse(String(options?.body));return Response.json({role:'customer',account_type:'customer',access_token:'fixture-access',refresh_token:'fixture-refresh'});};
 try{const response=await POST(request('auth/otp/verify',{app:'admin',phone:'0000000000',code:'000000'}),context('auth/otp/verify'));assert.equal(response.status,200);assert.equal(received!.app,'customer');assert.deepEqual(await response.json(),{ok:true});const cookie=response.headers.get('set-cookie')!;assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=lax/i);assert.match(cookie,/Path=\/api\/commerce/);}finally{globalThis.fetch=original;delete process.env.COMMERCE_API_URL;}
});
test('non-customer sessions never get stored',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>Response.json({role:'store_owner',account_type:'store_owner',access_token:'fixture-access',refresh_token:'fixture-refresh'});
 try{const response=await POST(request('auth/otp/verify',{}),context('auth/otp/verify'));assert.equal(response.status,403);assert.equal(response.headers.get('set-cookie'),null);}finally{globalThis.fetch=original;}
});
test('upstream outages return a retryable error without leaking diagnostics',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('private-provider-value');};
 try{const response=await POST(request('auth/otp/request',{}),context('auth/otp/request'));assert.equal(response.status,503);assert.doesNotMatch(JSON.stringify(await response.json()),/private-provider-value/);}finally{globalThis.fetch=original;}
});
test('logout clears both cookies',async()=>{
 const response=await DELETE(new NextRequest(`${origin}/api/commerce/session`,{method:'DELETE',headers:{origin}}),context('session'));assert.equal(response.status,200);assert.match(response.headers.get('set-cookie')!,/Max-Age=0/);
});
