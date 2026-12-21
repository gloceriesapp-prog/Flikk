// Explicit user-approved runtime-only local exception. No config or client
// error objects are printed; this loader never writes credentials to a file.
import {readFile} from 'node:fs/promises';
if(!process.argv.includes('--approved-local-runtime'))throw Error('This loader requires the explicit local-runtime exception.');
const allowed=new Set(['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','DATABASE_URL','SUPABASE_DB_URL']);
for(const file of ['apps/admin/.env.local','apps/admin/.env','backend/.env.local','backend/.env']){
 let text;try{text=await readFile(new URL('../../'+file,import.meta.url),'utf8');}catch{continue;}
 for(const line of text.split(/\r?\n/)){
  const m=line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if(!m||!allowed.has(m[1])||process.env[m[1]])continue;
  let v=m[2];if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);
  process.env[m[1]]=v;
 }
}
process.env.NEXT_PUBLIC_SUPABASE_URL??=process.env.SUPABASE_URL;
if(!process.env.NEXT_PUBLIC_SUPABASE_URL||new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname!=='cdnfpaolzkpqetmmpyzh.supabase.co')throw Error('Mumbai project verification failed.');
const action=process.argv.find(a=>['audit','apply','migrate','verify','layout','server','restore-fresh','taxonomy-audit','chip-check','taxonomy-apply','taxonomy-verify','taxonomy-smoke','cleanup-audit','cleanup-apply','show-selected','show-selected-smoke','eight-pages-smoke'].includes(a));
if(!action)throw Error('Choose an allowed catalogue operation.');
if(action==='server') {
  const {spawn}=await import('node:child_process');
  process.env.SUPABASE_URL=process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.ALLOW_PRODUCTION_DATABASE='true';
  process.env.PORT='4000';
  const child=spawn(process.execPath,['scripts/dev.mjs'],{cwd:new URL('../../backend/',import.meta.url),env:process.env,stdio:'inherit'});
  process.once('SIGTERM',()=>child.kill('SIGTERM'));
  process.once('SIGINT',()=>child.kill('SIGINT'));
  child.once('exit',code=>{process.exitCode=code??1;});
} else await import('./'+action+'.mjs');
