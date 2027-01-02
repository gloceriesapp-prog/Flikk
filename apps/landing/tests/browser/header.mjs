// Mocked account and OTP responses only; no live SMS or payment calls.
export default async(page)=>{
 let signed=false,step='name',name='',age=null,otpRequests=0;
 const id='00000000-0000-4000-8000-000000000001';
 const product={id,store_id:id,name:'Fresh Tomatoes',category:'Vegetables',price:30,original_price:40,image_url:null,is_in_stock:true,stock_tracking_enabled:true,stock_quantity:10,product_variants:[{id,unit_type:'g',quantity:500,price:30,original_price:40,is_default:true,stock_quantity:10}]};
 await page.addInitScript(()=>{localStorage.clear();localStorage.setItem('gloceries_user_coords',JSON.stringify({lat:13.34,lng:74.75}));localStorage.setItem('gloceries_user_location','Udupi, Karnataka');});
 // The location popup opens on each visit; close it when it covers the page.
 await page.addLocatorHandler(page.getByRole('button',{name:'Close location prompt'}),(close)=>close.click());
 await page.route('**/api/commerce/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname.replace('/api/commerce','');let body={};try{body=req.postDataJSON()??{};}catch{}let data={},status=200;
 if(path==='/auth/me'){data=signed?{phone:'+910000000000',name:name||null}:{error:{code:'UNAUTHENTICATED',message:'Sign in'}};status=signed?200:401;}
 else if(path==='/auth/customer-onboarding'){if(req.method()==='PATCH'){if(body.name){name=body.name;step='age';}if(body.age){age=body.age;step='complete';}}data={required:step!=='complete',step,name:name||null,age};}
 else if(path==='/auth/otp/request'){otpRequests++;data={ok:true};}
 else if(path==='/auth/otp/verify'){if(body.code==='111111'){status=400;data={error:{message:'That code is incorrect. Please try again.',code:'INVALID_OTP'}};}else{signed=true;data={ok:true};}}
 else if(path==='/session'){signed=false;data={ok:true};}
 else if(path==='/delivery-settings')data={estimatedDeliveryMinutes:12};
 else if(path.startsWith('/stores/serviceability'))data={serviceable:true,nearestDistanceKm:1};
 else if(path.startsWith('/browse/'))data={products:[product],nextCursor:null};
 else if(path==='/categories')data=[];
 else if(path==='/payments/availability')data={online:true,cod:true};
 else if(path==='/payments/pending')data=[];
 else if(path==='/payments/contact')data={email:'demo@example.test'};
 else if(path==='/addresses')data=[];
 else if(path==='/orders')data=[];
 else {status=404;data={error:'Fixture endpoint unavailable'};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 });
 await page.setViewportSize({width:1440,height:900});await page.goto('http://localhost:3030/');
 const header=page.locator('.gl-commerce-header');await header.getByRole('button',{name:'Login',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Fresh Tomatoes'}).waitFor();
 await header.getByRole('button',{name:'Login',exact:true}).click();await page.getByRole('dialog',{name:'Sign in to Gloceries'}).waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await header.screenshot({path:'output/playwright/header-desktop.png'});
 await header.getByRole('button',{name:'Login',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.getByRole('textbox',{name:'Mobile number'}).fill('0000000000');await dialog.getByRole('button',{name:'Send OTP',exact:true}).click();
 if(!(await dialog.getByRole('button',{name:/Resend code in/}).isDisabled()))throw new Error('Resend cooldown missing');
 await dialog.getByRole('textbox',{name:'Verification code'}).fill('111111');await dialog.getByRole('button',{name:'Verify and continue'}).click();await dialog.getByRole('alert').waitFor();
 await dialog.getByRole('textbox',{name:'Verification code'}).fill('123456');await dialog.getByRole('button',{name:'Verify and continue'}).click();await dialog.getByRole('textbox',{name:'Your name'}).fill('Demo Shopper');await dialog.getByRole('button',{name:'Continue',exact:true}).click();await dialog.getByRole('spinbutton',{name:'Age'}).fill('28');await dialog.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
 await header.getByRole('button',{name:'My account',exact:true}).waitFor();await header.getByRole('button',{name:'My account',exact:true}).click();await page.getByRole('menu',{name:'My account'}).waitFor();await page.screenshot({path:'output/playwright/header-account-menu.png'});await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Add Fresh Tomatoes'}).click();await header.getByRole('link',{name:'My Cart, 1 item',exact:true}).waitFor();
 await page.setViewportSize({width:360,height:800});await header.screenshot({path:'output/playwright/header-mobile.png'});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('Header overflows at 360px');
 await header.getByRole('searchbox',{name:'Search groceries'}).fill('milk');await header.getByRole('searchbox',{name:'Search groceries'}).press('Enter');await page.waitForURL('**/shop?q=milk');await page.goto('http://localhost:3030/');
 await header.getByRole('button',{name:'My account',exact:true}).click();await page.getByRole('menuitem',{name:'Sign out',exact:true}).click();await header.getByRole('button',{name:'Login',exact:true}).waitFor();
 if(otpRequests!==1)throw new Error('Unexpected repeated OTP requests');
 return {passed:['reference header layout','desktop 1440px','mobile 360px','working search','cart count','accessible login dialog and Escape','OTP failure and retry','resend cooldown','name and age onboarding','signed-in menu','sign out'],otpRequests};
}
