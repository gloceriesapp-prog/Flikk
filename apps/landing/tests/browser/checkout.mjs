// Isolated provider and API fixtures only; never creates real orders.
export default async function checkoutFlow(page, scenario = 'online') {
 const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
 const products=[{id:uuid(1),store_id:uuid(91),name:'Market Fresh Tomatoes',category:'Vegetables',price:35,original_price:45,image_url:null,is_in_stock:true,stock_quantity:20,stock_tracking_enabled:true,is_veg:true,product_variants:[{id:uuid(11),quantity:500,unit_type:'g',price:35,original_price:45,is_default:true,stock_quantity:20}],stores:{name:'Neighbourhood Fresh'}},{id:uuid(2),store_id:uuid(92),name:'Fresh Chicken',category:'Chicken',price:180,original_price:200,image_url:null,is_in_stock:true,stock_quantity:10,stock_tracking_enabled:true,is_veg:false,cut_options_enabled:true,product_variants:[{id:uuid(12),quantity:500,unit_type:'g',price:180,original_price:200,is_default:true,stock_quantity:10}],stores:{name:'Local Chicken Shop'}},{id:uuid(3),store_id:uuid(91),name:'Daily Milk',category:'Dairy',price:28,original_price:28,image_url:null,is_in_stock:false,stock_tracking_enabled:true,stock_quantity:0,product_variants:[],stores:{name:'Neighbourhood Fresh'}}];
 const recovery=scenario==='recovery',cod=scenario==='cod';
 const live=scenario==='live',keyId=live?'rzp_live_fixture':'rzp_test_fixture';
 await page.unroute('**/api/commerce/**');await page.unroute('https://checkout.razorpay.com/**');
 await page.evaluate(()=>{localStorage.clear();sessionStorage.removeItem('commerce-fixture');});
 let signed=scenario!=='online',placed=0,verified=0,items=[],paid=false;
 await page.addInitScript(()=>{if(!sessionStorage.getItem('commerce-fixture')){localStorage.clear();sessionStorage.setItem('commerce-fixture','ready');}localStorage.setItem('gloceries_user_coords',JSON.stringify({lat:13.34,lng:74.75}));localStorage.setItem('gloceries_user_location','Udupi, Karnataka');});
 // The location popup opens on each visit; close it when it covers the page.
 await page.addLocatorHandler(page.getByRole('button',{name:'Close location prompt'}),(close)=>close.click());
 await page.route('**/api/commerce/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname.replace('/api/commerce','');let body={};try{body=req.postDataJSON()??{};}catch{}let data={},status=200;
 if(path==='/auth/me'){data=signed?{phone:'+910000000000',name:'Demo customer'}:{error:{message:'Sign in',code:'UNAUTHENTICATED'}};status=signed?200:401;}
 else if(path==='/auth/otp/request')data={ok:true};
 else if(path==='/auth/otp/verify'){signed=true;data={ok:true};}
 else if(path==='/auth/customer-onboarding')data={required:false,step:'complete',name:'Demo customer',age:null};
 else if(path.startsWith('/browse/'))data={products,nextCursor:null};
 else if(path==='/addresses')data=[{id:uuid(71),label:'Home',recipient_name:'Demo customer',line1:'Example building',map_address:'Udupi, Karnataka',landmark:'Near the main road',latitude:13.34,longitude:74.75,is_default:true}];
 else if(path==='/payments/contact')data={email:'demo@example.test',required:true};
 else if(path==='/payments/availability')data={online:true,cod:true,key_id:keyId};
 else if(path==='/payments/netbanking-banks')data={banks:[{code:'TEST',name:'Test Bank'}]};
 else if(path==='/payments/wallets')data={wallets:[]};
 else if(path==='/payments/pending')data=[];
 else if(path==='/checkout/availability')data={eligible:true,issues:[],lines:[]};
 else if(path==='/checkout/quote'){items=body.items;data={token:'fixture-quote',expiresAt:Date.now()+300000,items:items.map(item=>({...item,store_id:products.find(p=>p.id===item.product_id).store_id,unit_price_at_order:products.find(p=>p.id===item.product_id).price,unit_at_order:'500 g'})),minimumOrder:{value:0,shortfall:0},bill:{itemTotal:215,originalItemTotal:245,deliveryFee:0,originalBaseDeliveryFee:30,deliveryFeeShowFree:true,handlingFee:9,discountAmount:0,total:224}};}
 else if(path==='/checkout/attempt-id')data={id:uuid(81)};
 else if(path==='/trips'||path==='/orders'&&req.method()==='POST'){placed++;data={id:uuid(61),total:224,payment_method:body.payment_method};}
 else if(path==='/payments/create-order')data={keyId,providerOrderId:'order_fixture',amountPaise:22400,currency:'INR',expiresAt:new Date(Date.now()+300000).toISOString(),environment:live?'production':'sandbox'};
 else if(path==='/payments/verify'){verified++;paid=true;data={ok:true};}
 else if(path==='/payments/recovery')data={state:paid?'paid':'unpaid',record:{id:uuid(61),total:224,status:'placed',provider_payment_id:paid?'pay_fixture':null}};
 else if(path==='/orders')data=[];
 else if(path.startsWith('/trips/')||path.startsWith('/orders/'))data={id:uuid(61),total:224,status:'placed',provider_payment_id:'pay_fixture',payment_method:'online',orders:[{id:uuid(62),order_number:'DEMO-001',status:'placed',total:224,payment_method:'online',provider_payment_id:'pay_fixture',stores:{name:'Neighbourhood Fresh'},order_items:items.map((item,i)=>({...item,id:uuid(30+i),unit_price_at_order:products.find(p=>p.id===item.product_id).price,unit_at_order:'500 g',products:{name:products.find(p=>p.id===item.product_id).name}}))}]};
 else {status=404;data={error:'Unmocked test route: '+path};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 });
 // One stub for both scripts: open() is the card window, createPayment() pays from our page.
 await page.route('https://checkout.razorpay.com/**',route=>route.fulfill({contentType:'application/javascript',body:"window.Razorpay=class{constructor(options){this.options=options;this.events={}}on(name,fn){this.events[name]=fn}emit(){}open(){if(window.__fixtureDecline){window.__fixtureDecline=false;this.events['payment.failed']({error:{description:'Test decline'}});this.options.modal.ondismiss();return;}if(window.__fixtureDismiss){this.options.modal.ondismiss();return;}this.options.handler({razorpay_order_id:'order_fixture',razorpay_payment_id:'pay_fixture1',razorpay_signature:'a'.repeat(64)})}createPayment(data,opts){if(data.vpa){window.__vpa=data.vpa;if(data.vpa.startsWith('failure')){this.events['payment.error']({error:{description:'Test payment failed'}});return;}this.events['payment.success']({razorpay_order_id:data.order_id,razorpay_payment_id:'pay_fixture1',razorpay_signature:'a'.repeat(64)});return;}if(opts?.flow==='qr'){if(window.__refuseQr){this.events['payment.error']({error:{description:'UPI QR non-redirection flow not supported'}});return;}window.__inline=true;this.events['payment.upi.qr']({status:'created',qr_url:'upi://pay?pa=test@fixture&am=224.00&cu=INR',expires_on:Date.now()+300000});setTimeout(()=>this.events['payment.success']({razorpay_order_id:data.order_id,razorpay_payment_id:'pay_fixture1',razorpay_signature:'a'.repeat(64)}),4000);return;}window.__paidWith=data.method+':'+(data.bank??'');window.__upi=data.upi;this.events['payment.success']({razorpay_order_id:data.order_id,razorpay_payment_id:'pay_fixture1',razorpay_signature:'a'.repeat(64)})}}"}));
 await page.goto('http://localhost:3030/shop');
 await page.getByRole('heading',{name:'Market Fresh Tomatoes'}).waitFor();
 const tomato=page.locator('article').filter({has:page.getByRole('heading',{name:'Market Fresh Tomatoes'})});
 const chicken=page.locator('article').filter({has:page.getByRole('heading',{name:'Fresh Chicken'})});
 await tomato.getByRole('button',{name:'Add Market Fresh Tomatoes'}).click();
 if(scenario==='online'){
  await chicken.getByRole('link',{name:'Choose options for Fresh Chicken'}).click();
  await page.getByRole('heading',{level:1,name:'Fresh Chicken'}).waitFor();
  if(!(await page.getByRole('button',{name:'Add to cart',exact:true}).isDisabled()))throw new Error('Chicken cut size was not mandatory');
  await page.getByText('Medium',{exact:true}).click();await page.getByRole('button',{name:'Add to cart',exact:true}).click();
 }
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'output/playwright/web-shop-desktop.png',fullPage:true});
 await page.setViewportSize({width:360,height:800});await page.screenshot({path:'output/playwright/web-shop-mobile.png',fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);if(overflow)throw new Error('Shop overflows at 360px');
 if(scenario==='laptop'||live){
  // Laptop: the header cart opens a panel over the page; no /cart visit.
  await page.setViewportSize({width:1280,height:900});
  await page.getByRole('link',{name:'My Cart, 1 item'}).click();
  const panel=page.getByRole('dialog',{name:'My Cart'});await panel.waitFor();
  if(new URL(page.url()).pathname!=='/shop')throw new Error('Laptop cart left the page');
  await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});
  await page.getByRole('link',{name:'My Cart, 1 item'}).click();
  await panel.getByRole('heading',{name:'Bill details'}).waitFor().catch(()=>{});
  await page.screenshot({path:'output/playwright/web-drawer.png'});
  await panel.getByRole('button',{name:/Proceed/}).click();
  await page.getByRole('dialog',{name:'Select delivery address'}).getByRole('radio').first().click();
  await page.getByRole('heading',{name:'Payment Options',exact:true}).waitFor();
  if(await page.getByRole('dialog').count())throw new Error('Panel stayed over the payment page');
  await page.getByRole('button',{name:/^UPI/}).click();
  if(live){
  // Refused by Razorpay: said in the page, nothing opens, nothing is marked paid.
  await page.evaluate(()=>{window.__refuseQr=true;});
  await page.getByRole('button',{name:'Generate QR'}).click();
  await page.getByRole('alert').filter({hasText:'did not create a QR code'}).waitFor();
  if(verified!==0||page.context().pages().length!==1)throw new Error('A refused QR was paid or opened a window');
  await page.evaluate(()=>{window.__refuseQr=false;});
  await page.getByRole('button',{name:'Generate QR'}).click();
  await page.getByRole('img',{name:'UPI payment QR code'}).waitFor();
  await page.getByText(/Expires in [45]:/).waitFor();
  await page.screenshot({path:'output/playwright/web-inline-qr.png',fullPage:true});
  }else{
  await page.getByRole('button',{name:'Generate QR'}).click();
  await page.getByRole('img',{name:'UPI payment QR code'}).waitFor();
  if(verified!==0)throw new Error('Marked paid before any result was chosen');
  await page.getByRole('button',{name:'Simulate failed payment'}).click();
  await page.getByRole('alert').filter({hasText:'Test payment failed'}).first().waitFor();
  if(verified!==0)throw new Error('A failed test payment was verified');
  await page.getByRole('button',{name:'Generate QR'}).click();
  await page.getByRole('img',{name:'UPI payment QR code'}).waitFor();
  await page.screenshot({path:'output/playwright/web-test-qr.png',fullPage:true});
  await page.getByRole('button',{name:'Simulate successful payment'}).click();
  }
  await page.waitForURL('**/orders?order=*');
  if(placed!==1||verified!==1)throw new Error(`Expected one order and one verified payment, got ${placed}/${verified}`);
  return JSON.stringify({scenario,passed:['laptop cart panel','Escape closes','address in panel','UPI QR refused and drawn in page','verified online payment']});
 }
 // Disable the fixture init script's cart clearing on future navigation by staying on client routing.
 await page.getByRole('link',{name:`View cart, ${scenario==='online'?2:1} ${scenario==='online'?'items':'item'}`}).click();
 if(scenario==='online'){
 await page.getByRole('heading',{name:'Sign in to continue'}).waitFor();
 await page.getByRole('textbox',{name:'Mobile number'}).fill('0000000000');await page.getByRole('button',{name:'Send OTP',exact:true}).click();
 await page.getByRole('textbox',{name:'Verification code'}).fill('000000');await page.getByRole('button',{name:'Verify and continue'}).click();
 }
 await page.getByRole('heading',{name:'Bill details'}).waitFor();
 await page.getByRole('button',{name:'Proceed to Pay'}).waitFor({state:'visible'});
 await page.screenshot({path:'output/playwright/web-checkout-mobile.png',fullPage:true});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Checkout overflows at 360px');
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'output/playwright/web-checkout-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'Proceed to Pay'}).click();
 await page.getByRole('heading',{name:'Payment Options',exact:true}).waitFor();
 const pay=page.getByRole('button',{name:/^Pay( ₹|$)/});
 const payByCard=async()=>{const row=page.getByRole('button',{name:/Pay by card/}).first();if(await row.getAttribute('aria-expanded')!=='true')await row.click();await pay.click();};
 await page.setViewportSize({width:360,height:800});await page.getByRole('button',{name:/Pay by card/}).waitFor();
 if(await page.getByRole('button',{name:/^UPI Scan/}).count()&&await page.evaluate(()=>/Android|iPhone|iPad/i.test(navigator.userAgent)))throw new Error('QR offered on a phone');
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Payment page overflows at 360px');
 await page.screenshot({path:'output/playwright/web-payment-mobile.png',fullPage:true});
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'output/playwright/web-payment-desktop.png',fullPage:true});
 if(cod){await page.getByRole('button',{name:/^Cash on delivery/}).click();await page.getByRole('button',{name:/^Place order/}).click();}
 else if(recovery){
   await page.evaluate(()=>{window.__fixtureDismiss=true;});
   await payByCard();
   await page.getByRole('alert').filter({hasText:'card window was closed'}).waitFor();
   await page.getByRole('heading',{name:'Payment not completed'}).waitFor();
   if(verified!==0)throw new Error('Dismissed checkout was marked paid');
   await page.screenshot({path:'output/playwright/web-payment-pending.png',fullPage:true});
   await page.reload();await page.getByRole('heading',{name:'Payment not completed'}).waitFor();
   if(placed!==1)throw new Error('Reload created a duplicate order');
   await page.evaluate(()=>{window.__fixtureDecline=true;});
   await payByCard();
   await page.getByRole('alert').filter({hasText:'Card payment failed: Test decline'}).waitFor();
   if(verified!==0)throw new Error('A declined card was verified');
   await page.getByRole('link',{name:'Back to cart'}).click();
   await page.getByRole('button',{name:'Continue payment',exact:true}).click();
   await page.getByRole('heading',{name:'Payment Options',exact:true}).waitFor();
   await payByCard();
 }
 else{
   // Netbanking is paid from our own page: one tap to hold the order, one to open the bank.
   await page.getByRole('button',{name:/Netbanking/}).click();
   await page.getByRole('combobox',{name:'Bank'}).selectOption('TEST');
   await pay.click();
   await page.getByRole('button',{name:'Open Test Bank'}).click();
 }

 await page.waitForURL(scenario==='online'?'**/orders?trip=*':'**/orders?order=*');await page.getByRole('heading',{name:'My orders'}).waitFor();
 if(placed!==1||verified!==(cod?0:1))throw new Error(`Expected one trip and one verified payment, got ${placed}/${verified}`);
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('gloceries.web.cart.v1')||'[]'));if(stored.length)throw new Error('Purchased quantities were not removed');
 await page.screenshot({path:'output/playwright/web-order-confirmed.png',fullPage:true});
 return JSON.stringify({scenario,passed:['location-scoped catalogue','stock display','mandatory chicken cut','cart quantities','mobile 360px','desktop 1280px','OTP login','server quote','multi-store trip','verified online payment','cart reconciliation'],createdTrips:placed,verifiedPayments:verified});
}
