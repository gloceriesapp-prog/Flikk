import {beforeEach,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({authorized:true,copy:{} as Record<string,unknown>,revision:'2026-12-15T10:00:00.000Z',written:null as Record<string,unknown>|null,conflict:false,tables:[] as string[]}));
vi.mock('@/lib/auth/requireAdmin',()=>({requireAdmin:async()=>state.authorized?{denied:null,actor:{id:'admin'}}:{denied:new Response('{}',{status:401}),actor:null}}));
vi.mock('@/features/shopper-catalogue/server',()=>({readNavigationProducts:async()=>[],editorTree:(_p:unknown,copy:unknown,revision:unknown)=>({copy,revision})}));
vi.mock('@/lib/supabase/admin',()=>({supabaseAdmin:{from:(table:string)=>{
 state.tables.push(table);let writing=false;
 const q={select:()=>q,eq:()=>q,update:(fields:Record<string,unknown>)=>{writing=true;state.written=fields;return q;},insert:()=>q,maybeSingle:async()=>({data:writing?(state.conflict?null:{copy:state.written!.copy,updated_at:'2026-12-15T10:00:01.000Z'}):{copy:state.copy,updated_at:state.revision},error:null})};return q;
}}}));
import {GET,PATCH} from '../../../apps/admin/src/app/api/catalogue-navigation/route';
const item={kind:'sidebar',id:'81000000-0000-4000-8000-000000000101'};
const request=(extra:Record<string,unknown>)=>new Request('https://admin.test/api/catalogue-navigation',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...item,revision:state.revision,...extra})});
beforeEach(()=>{state.authorized=true;state.copy={'about.note':'Keep'};state.written=null;state.conflict=false;state.tables=[];});
it('requires Admin authentication for reads and writes',async()=>{state.authorized=false;expect((await GET()).status).toBe(401);expect((await PATCH(request({name:'Daily'}))).status).toBe(401);expect(state.tables).toEqual([]);});
it('persists only the requested override and retains unrelated content',async()=>{const r=await PATCH(request({imageUrl:'https://images.gloceries.com/categories/daily.webp'}));expect(r.status).toBe(200);expect(state.written?.copy).toEqual({'about.note':'Keep','catalogue.sidebar.s101.image':'https://images.gloceries.com/categories/daily.webp'});expect(new Set(state.tables)).toEqual(new Set(['app_content']));});
it('rejects a stale editor before writing',async()=>{expect((await PATCH(request({name:'Daily',revision:'2026-01-01T00:00:00.000Z'}))).status).toBe(409);expect(state.written).toBeNull();});
it('detects a concurrent edit between reading and saving',async()=>{state.conflict=true;expect((await PATCH(request({name:'Daily'}))).status).toBe(409);});
it('rejects invalid images before a database write',async()=>{expect((await PATCH(request({imageUrl:'http://unsafe.test/a.png'}))).status).toBe(400);expect(state.written).toBeNull();});
