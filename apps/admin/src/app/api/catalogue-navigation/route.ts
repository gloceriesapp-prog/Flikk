import {NextResponse} from 'next/server';
import {requireAdmin} from '@/lib/auth/requireAdmin';
import {supabaseAdmin} from '@/lib/supabase/admin';
import {editorTree,readNavigationProducts} from '@/features/shopper-catalogue/server';
import {patchNavigation} from '../../../../../../packages/category-navigation/settings.cjs';

export async function GET(){
 const {denied}=await requireAdmin();if(denied)return denied;
 try{
  const [r,products]=await Promise.all([supabaseAdmin.from('app_content').select('copy,updated_at').eq('id',true).maybeSingle(),readNavigationProducts()]);
  if(r.error)throw Error('Could not load category settings.');
  return NextResponse.json(editorTree(products,r.data?.copy??{},r.data?.updated_at??null));
 }catch(err){return NextResponse.json({error:err instanceof Error?err.message:'Could not load categories.'},{status:500});}
}
export async function PATCH(request:Request){
 const {denied,actor}=await requireAdmin();if(denied)return denied;
 let body:Record<string,unknown>;
 try{body=await request.json();if(!body||typeof body!=='object'||Array.isArray(body))throw Error();}catch{return NextResponse.json({error:'Send valid category changes.'},{status:400});}
 const r=await supabaseAdmin.from('app_content').select('copy,updated_at').eq('id',true).maybeSingle();
 if(r.error)return NextResponse.json({error:'Could not read saved categories.'},{status:500});
 if(body.revision!==(r.data?.updated_at??null))return NextResponse.json({error:'Categories changed in another editor. Reload before saving.'},{status:409});
 let copy;
 try{copy=patchNavigation(r.data?.copy??{},body);}catch(err){return NextResponse.json({error:err instanceof Error?err.message:'Invalid category changes.'},{status:400});}
 const fields={copy,updated_at:new Date().toISOString(),updated_by:actor.id};
 const write=r.data?supabaseAdmin.from('app_content').update(fields).eq('id',true).eq('updated_at',r.data.updated_at):supabaseAdmin.from('app_content').insert({id:true,...fields});
 const saved=await write.select('copy,updated_at').maybeSingle();
 if((!saved.error&&!saved.data)||saved.error?.code==='23505')return NextResponse.json({error:'Categories changed in another editor. Reload before saving.'},{status:409});
 if(saved.error)return NextResponse.json({error:'Could not save category changes.'},{status:500});
 return NextResponse.json({revision:saved.data!.updated_at});
}
