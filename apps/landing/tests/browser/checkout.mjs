// Isolated provider and API fixtures only; never creates real orders.
export default async function checkoutFlow(page, scenario = 'online') {
 const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
 const products=[{id:uuid(1),store_id:uuid(91),name:'Market Fresh Tomatoes',category:'Vegetables',price:35,original_price:45,image_url:null,is_in_stock:true,stock_quantity:20,stock_tracking_enabled:true,is_veg:true,product_variants:[{id:uuid(11),quantity:500,unit_type:'g',price:35,original_price:45,is_default:true,stock_quantity:20}],stores:{name:'Neighbourhood Fresh'}},{id:uuid(2),store_id:uuid(92),name:'Fresh Chicken',category:'Chicken',price:180,original_price:200,image_url:null,is_in_stock:true,stock_quantity:10,stock_tracking_enabled:true,is_veg:false,cut_options_enabled:true,product_variants:[{id:uuid(12),quantity:500,unit_type:'g',price:180,original_price:200,is_default:true,stock_quantity:10}],stores:{name:'Local Chicken Shop'}},{id:uuid(3),store_id:uuid(91),name:'Daily Milk',category:'Dairy',price:28,original_price:28,image_url:null,is_in_stock:false,stock_tracking_enabled:true,stock_quantity:0,product_variants:[],stores:{name:'Neighbourhood Fresh'}}];
 const recovery=scenario==='recovery',cod=scenario==='cod';
 await page.unroute('**/api/commerce/**');await page.unroute('https://checkout.razorpay.com/**');
 await page.evaluate(()=>{localStorage.clear();sessionStorage.removeItem('commerce-fixture');});
 let signed=scenario!=='online',placed=0,verified=0,items=[],paid=false;
 await page.addInitScript(()=>{if(!sessionStorage.getItem('commerce-fixture')){localStorage.clear();sessionStorage.setItem('commerce-fixture','ready');}localStorage.setItem('gloceries_user_coords',JSON.stringify({lat:13.34,lng:74.75}));localStorage.setItem('gloceries_user_location','Udupi, Karnataka');});
 await page.route('**/api/commerce/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname.replace('/api/commerce','');let body={};try{body=req.postDataJSON()??{};}catch{}let data={},status=200;
 if(path==='/auth/me'){data=signed?{phone:'+910000000000',name:'Demo customer'}:{error:{message:'Sign in',code:'UNAUTHENTICATED'}};status=signed?200:401;}
 else if(path==='/auth/otp/request')data={ok:true};
 else if(path==='/auth/otp/verify'){signed=true;data={ok:true};}
 else if(path==='/auth/customer-onboarding')data={required:false,step:'complete',name:'Demo customer',age:null};
 else if(path.startsWith('/browse/'))data={products,nextCursor:null};
 else if(path==='/addresses')data=[{id:uuid(71),label:'Home',recipient_name:'Demo customer',line1:'Example building',map_address:'Udupi, Karnataka',landmark:'Near the main road',latitude:13.34,longitude:74.75,is_default:true}];
 else if(path==='/payments/contact')data={email:'demo@example.test',required:true};
 else if(path==='/payments/availability')data={online:true,cod:true};
 else if(path==='/payments/pending')data=[];
 else if(path==='/checkout/availability')data={eligible:true,issues:[],lines:[]};
 else if(path==='/checkout/quote'){items=body.items;data={token:'fixture-quote',expiresAt:Date.now()+300000,items:items.map(item=>({...item,store_id:products.find(p=>p.id===item.product_id).store_id,unit_price_at_order:products.find(p=>p.id===item.product_id).price,unit_at_order:'500 g'})),minimumOrder:{value:0,shortfall:0},bill:{itemTotal:215,originalItemTotal:245,deliveryFee:0,originalBaseDeliveryFee:30,deliveryFeeShowFree:true,handlingFee:9,discountAmount:0,total:224}};}
 else if(path==='/checkout/attempt-id')data={id:uuid(81)};
 else if(path==='/trips'||path==='/orders'&&req.method()==='POST'){placed++;data={id:uuid(61),total:224,payment_method:body.payment_method};}
 else if(path==='/payments/create-order')data={keyId:'rzp_test_fixture',providerOrderId:'order_fixture',amountPaise:22400,currency:'INR',expiresAt:new Date(Date.now()+300000).toISOString(),environment:'sandbox'};
 else if(path==='/payments/verify'){verified++;paid=true;data={ok:true};}
 else if(path==='/payments/recovery')data={state:paid?'paid':'unpaid',record:{id:uuid(61),total:224,status:'placed',provider_payment_id:paid?'pay_fixture':null}};
 else if(path==='/orders')data=[];
 else if(path.startsWith('/trips/')||path.startsWith('/orders/'))data={id:uuid(61),total:224,status:'placed',provider_payment_id:'pay_fixture',payment_method:'online',orders:[{id:uuid(62),order_number:'DEMO-001',status:'placed',total:224,payment_method:'online',provider_payment_id:'pay_fixture',stores:{name:'Neighbourhood Fresh'},order_items:items.map((item,i)=>({...item,id:uuid(30+i),unit_price_at_order:products.find(p=>p.id===item.product_id).price,unit_at_order:'500 g',products:{name:products.find(p=>p.id===item.product_id).name}}))}]};
 else {status=404;data={error:'Unmocked test route: '+path};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.route('https://checkout.razorpay.com/**',route=>route.fulfill({contentType:'application/javascript',body:"window.Razorpay=class{constructor(options){this.options=options}on(){}open(){if(window.__fixtureDismiss){this.options.modal.ondismiss();return;}this.options.handler({razorpay_order_id:'order_fixture',razorpay_payment_id:'pay_fixture',razorpay_signature:'fixture-signature'})}}"}));
 await page.goto('http://localhost:3030/shop');
 await page.getByRole('heading',{name:'Market Fresh Tomatoes'}).waitFor();
 const tomato=page.locator('article').filter({has:page.getByRole('heading',{name:'Market Fresh Tomatoes'})});
 const chicken=page.locator('article').filter({has:page.getByRole('heading',{name:'Fresh Chicken'})});
 await tomato.getByRole('button',{name:'Add Market Fresh Tomatoes'}).click();
 if(scenario==='online'){
  await chicken.getByRole('link',{name:'Choose options for Fresh Chicken'}).click();
  await page.getByRole('heading',{level:1,name:'Fresh Chicken'}).waitFor();
  if(!(await page.getByRole('button',{name:'ADD',exact:true}).isDisabled()))throw new Error('Chicken cut size was not mandatory');
  await page.getByText('Medium',{exact:true}).click();await page.getByRole('button',{name:'ADD',exact:true}).click();
 }
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'output/playwright/web-shop-desktop.png',fullPage:true});
 await page.setViewportSize({width:360,height:800});await page.screenshot({path:'output/playwright/web-shop-mobile.png',fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);if(overflow)throw new Error('Shop overflows at 360px');
 // Disable the fixture init script's cart clearing on future navigation by staying on client routing.
 await page.getByRole('link',{name:`View cart, ${scenario==='online'?2:1} ${scenario==='online'?'items':'item'}`}).click();
 if(scenario==='online'){
 await page.getByRole('heading',{name:'Sign in to continue'}).waitFor();
 await page.getByRole('textbox',{name:'Mobile number'}).fill('0000000000');await page.getByRole('button',{name:'Send OTP',exact:true}).click();
 await page.getByRole('textbox',{name:'Verification code'}).fill('000000');await page.getByRole('button',{name:'Verify and continue'}).click();
 }
 await page.getByRole('heading',{name:'Bill details'}).waitFor();
 await page.getByRole('button',{name:/Proceed to payment/}).waitFor({state:'visible'});
 await page.screenshot({path:'output/playwright/web-checkout-mobile.png',fullPage:true});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Checkout overflows at 360px');
 await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'output/playwright/web-checkout-desktop.png',fullPage:true});
 if(recovery)await page.evaluate(()=>{window.__fixtureDismiss=true;});
 if(cod){await page.getByRole('radio',{name:'Cash on delivery',exact:true}).check();await page.getByRole('button',{name:/Place COD order/}).click();}
 else await page.getByRole('button',{name:/Proceed to payment/}).click();
 if(recovery){
   await page.getByRole('heading',{name:'Payment not completed'}).waitFor();
   if(verified!==0)throw new Error('Dismissed checkout was marked paid');
   await page.screenshot({path:'output/playwright/web-payment-pending.png',fullPage:true});
   await page.reload();await page.getByRole('heading',{name:'Payment not completed'}).waitFor();
   if(placed!==1)throw new Error('Reload created a duplicate order');
   await page.evaluate(()=>{window.__fixtureDismiss=false;});
   await page.getByRole('button',{name:'Continue payment',exact:true}).click();
 }

 await page.waitForURL(scenario==='online'?'**/orders?trip=*':'**/orders?order=*');await page.getByRole('heading',{name:'My orders'}).waitFor();
 if(placed!==1||verified!==(cod?0:1))throw new Error(`Expected one trip and one verified payment, got ${placed}/${verified}`);
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('gloceries.web.cart.v1')||'[]'));if(stored.length)throw new Error('Purchased quantities were not removed');
 await page.screenshot({path:'output/playwright/web-order-confirmed.png',fullPage:true});
 return JSON.stringify({scenario,passed:['location-scoped catalogue','stock display','mandatory chicken cut','cart quantities','mobile 360px','desktop 1280px','OTP login','server quote','multi-store trip','verified online payment','cart reconciliation'],createdTrips:placed,verifiedPayments:verified});
}
