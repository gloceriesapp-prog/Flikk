import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {samePack}=require('../../packages/kitchen-catalogue/readiness.cjs');
const audit=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-audit.json'));
if(Date.now()-Date.parse(audit.auditedAt)>60*60*1000)throw Error('Refresh the catalogue audit before planning.');
const rows=audit.rows.map(row=>{
 const matches=row.matches;
 // Never choose a merchant arbitrarily; same-store exact duplicates may be
 // hidden, but the source ID remains recoverable for historical orders.
 const storeIds=new Set(matches.map(p=>p.store_id));
 if(storeIds.size>1)return {...row,productId:null,reason:'Multiple stores: review matching merchant'};
 const ordered=[...matches].sort((a,b)=>Number(Boolean(b.image_url))-Number(Boolean(a.image_url)) || Number(b.approval_status==='approved')-Number(a.approval_status==='approved') || a.id.localeCompare(b.id));
 const product=ordered[0];
 const price=row.price ?? (Number(product?.price)>1 ? Number(product.price) : null);
 const unit=row.unit ?? (product && samePack(product.unit,product.unit) ? product.unit : null);
 const pack=unit?.match(/^(\d+(?:\.\d+)?)\s*(kg|g|ml|l|pc)$/i);
 const reason=price==null?'Price pending':!pack?'Pack pending':null;
 return {code:row.code,name:row.name,unit,price,section:row.section,sectionId:row.sectionId,department:row.department,
  productId:product?.id??null,duplicates:ordered.slice(1).map(p=>p.id),imageUrl:product?.image_url??null,
  action:reason?'pending':product?'update':'draft',reason,
  quantity:pack?Number(pack[1]):null,unitType:pack?.[2].toLowerCase()??null};
});
await writeFile('/private/tmp/kitchen-catalogue-plan.json',JSON.stringify({auditedAt:audit.auditedAt,rows},null,2),{mode:0o600});
console.log(JSON.stringify({update:rows.filter(r=>r.action==='update').length,createImagePendingDraft:rows.filter(r=>r.action==='draft').length,pending:rows.filter(r=>r.action==='pending').map(r=>({code:r.code,name:r.name,reason:r.reason})),duplicatesHidden:rows.flatMap(r=>r.duplicates??[]).length,report:'/private/tmp/kitchen-catalogue-plan.json'}));
