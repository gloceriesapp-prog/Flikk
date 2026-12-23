import {catalogueWrite} from './catalogue-write.mjs';
// Dry-run by default. Credentials are injected at runtime (normally asm-exec).
// One catalogue RPC transaction per product, resumable media/product journal.
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {r2Config} from '../../packages/server-media/policy.cjs';
import {uploadPublicImage} from '../../packages/server-media/upload.cjs';
import {verifyPublicImage} from '../../packages/server-media/delivery.cjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const require=createRequire(path.join(root,'apps/admin/package.json'));
const {createClient}=require('@supabase/supabase-js');
const {S3Client,PutObjectCommand,DeleteObjectCommand}=require('@aws-sdk/client-s3');
const args=process.argv.slice(2),manifestPath=args[0];
const value=name=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1);
const storeId=value('--store'),apply=args.includes('--apply'),stock=value('--stock');
const only=value('--only')?.split(',');
if(!manifestPath||!storeId)throw Error('Usage: import-products.mjs prepared/manifest.json --store=UUID [--stock=COUNT] [--apply]');
const rows=JSON.parse(await readFile(manifestPath,'utf8'));
if(rows.length!==104||new Set(rows.map(r=>r.code)).size!==104||new Set(rows.map(r=>r.name.toLowerCase())).size!==104)throw Error('Expected 104 unique Parivar products.');
if(rows.some(r=>r.unitType!=='kg'||r.quantity!==1||!Number.isSafeInteger(r.price)||r.price<1||!r.imageFile||!['reviewed-region-repaired','visually-no-gemini-logo','visually-reviewed'].includes(r.cleanup)))throw Error('Unreviewed images or invalid pack/price.');
if(stock!==undefined&&(!/^\d+$/.test(stock)||Number(stock)>100000))throw Error('Stock must be a whole pack count, 0–100000.');
if(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname!=='xzaldrqsrvwmxntgrvgc.supabase.co')throw Error('Mumbai project verification failed; nothing changed.');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=result=>{if(result.error)throw Error('Database operation failed: '+result.error.code);return result.data;};
const store=check(await db.from('stores').select('id,name').eq('id',storeId).single());
const sub=check(await db.from('sub_categories').select('id,name,categories(id,name)').eq('name','Indian Sweets').single());
const existing=check(await db.from('products').select('id,name,image_url,product_variants(id,quantity,unit_type,stock_quantity)').eq('store_id',storeId));
const normal=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
for(const row of rows){
 const matches=existing.filter(p=>normal(p.name)===normal(row.name));
 if(matches.length>1)throw Error('Duplicate existing name: '+row.code+'. Resolve before applying.');
 row.existing=matches[0]??null;
}
if(only?.some(code=>!rows.some(row=>row.code===code)))throw Error('Unknown product code filter.');
console.log(JSON.stringify({selected:only?.length??rows.length,mode:apply?'apply':'dry-run',store:store.name,category:sub.categories.name,subCategory:sub.name,products:rows.length,update:rows.filter(r=>r.existing).length,create:rows.filter(r=>!r.existing).length,newPackStock:Number(stock??0),images:'reviewed'}));
if(!apply)process.exit(0);
const config=r2Config(process.env);
const client=new S3Client({region:'auto',endpoint:config.endpoint,forcePathStyle:true,credentials:{accessKeyId:config.accessKeyId,secretAccessKey:config.secretAccessKey},maxAttempts:2,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',requestHandler:{connectionTimeout:3000,requestTimeout:15000}});
const journalPath=path.join(path.dirname(manifestPath),'import-journal.json');
let journal={};try{journal=JSON.parse(await readFile(journalPath,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const save=()=>writeFile(journalPath,JSON.stringify(journal,null,2)+'\n',{mode:0o600});
for(const row of rows.filter(row=>!only||only.includes(row.code))){
 const bytes=await readFile(row.imageFile),hash=createHash('sha256').update(bytes).digest('hex');
 let entry=journal[row.code];
 if(entry&&entry.storeId!==storeId)throw Error('Journal belongs to another store.');
 if(!entry||entry.imageHash!==hash){
  const asset=await uploadPublicImage({config,db,verifyDelivery:verifyPublicImage,
   put:async(Key,Body)=>{await client.send(new PutObjectCommand({Bucket:config.bucket,Key,Body,ContentType:'image/webp',CacheControl:'public, max-age=31536000, immutable'}));},
   remove:async Key=>{await client.send(new DeleteObjectCommand({Bucket:config.bucket,Key}));}}, {folder:'products',scope:'0f1a2b3c-0000-4000-8000-0000000a11c0',bytes});
  entry=journal[row.code]={...asset,storeId,imageHash:hash};await save();
 }
 const pid=row.existing?.id??entry.productId??null;
 const pack=row.existing?.product_variants.find(v=>v.unit_type==='kg'&&Number(v.quantity)===1);
 const write=catalogueWrite({productId:pid,storeId,name:row.name,price:row.price,imageUrl:entry.url,category:sub.categories.name,subCategoryId:sub.id,pack,stock});
 const id=check(await db.rpc(write.rpc,write.args));
 entry.productId=id;entry.price=row.price;entry.saved=true;await save();
 // No platform markup or invented MRP. The PDF price is the customer price.
 check(await db.from('product_variants').update({platform_markup:0}).eq('product_id',id).eq('unit_type','kg').eq('quantity',1));
 console.log(row.code+': saved');
}
const ids=Object.values(journal).map(r=>r.productId).filter(Boolean);
const verified=check(await db.from('products').select('id,name,image_url,sub_category_id,approval_status,product_variants(unit_type,quantity,price,platform_markup)').in('id',ids));
for(const row of rows){const product=verified.find(p=>p.id===journal[row.code].productId),pack=product?.product_variants?.[0];if(!product||product.approval_status!=='approved'||product.name!==row.name||product.image_url!==journal[row.code].url||product.sub_category_id!==sub.id||product.product_variants.length!==1||pack.unit_type!=='kg'||Number(pack.quantity)!==1||Number(pack.price)!==row.price||Number(pack.platform_markup)!==0)throw Error('Read-back verification failed for '+row.code);}
console.log('Verified all 104 products, images, Indian Sweets category, 1 kg packs and exact prices.');
