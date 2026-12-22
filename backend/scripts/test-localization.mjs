// Disposable local PostgreSQL only. Does not read dotenv or hosted credentials.
import { execFileSync } from 'node:child_process';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const work=mkdtempSync(join(tmpdir(),'gloceries-localization-'));let started=false;
const run=(name,args,input)=>execFileSync(['initdb','pg_ctl'].includes(name)&&process.platform==='darwin'?`/opt/homebrew/opt/postgresql@17/bin/${name}`:name,args,{input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',work,'-p','65437','-d','postgres'];
const sql=s=>run('psql',args,s);
const assert=(condition,message)=>`DO $$ BEGIN IF NOT (${condition}) THEN RAISE EXCEPTION '${message}'; END IF; END $$;`;
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const record=(overrides={})=>({entity:'product',entityId:id(1),locale:'kn',source:{name:'Mackerel'},text:{name:'ಬಂಗುಡೆ'},status:'published',expectedRevision:0,nativeReviewed:false,synonyms:['Bangude'],...overrides});
const save=rows=>`SELECT save_localization_batch('reviewer@example.test','${JSON.stringify(rows).replaceAll("'","''")}'::jsonb);`;
const reject=statement=>{let rejected=false;try{sql(statement);}catch{rejected=true;}if(!rejected)throw new Error('Expected database rejection');};
try{
 run('initdb',['-D',join(work,'data'),'--no-locale','--encoding=UTF8','--auth-local=trust','--auth-host=reject']);
 run('pg_ctl',['-D',join(work,'data'),'-l',join(work,'log'),'-o',`-k ${work} -h "" -p 65437`,'-w','start']);started=true;
 sql(`CREATE EXTENSION pg_trgm;CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE users(id uuid PRIMARY KEY);CREATE TABLE stores(id uuid PRIMARY KEY,is_open boolean DEFAULT false,approved boolean DEFAULT true);
 CREATE TABLE categories(id uuid PRIMARY KEY,name text,is_active boolean DEFAULT true);CREATE TABLE sub_categories(id uuid PRIMARY KEY,category_id uuid,is_active boolean DEFAULT true);
 CREATE TABLE products(id uuid PRIMARY KEY,store_id uuid,name text,description text,local_name text,approval_status text DEFAULT 'approved',quick_tab_key text,preorder_enabled boolean DEFAULT false,price numeric DEFAULT 99,original_price numeric DEFAULT 120,is_veg boolean,sub_category_id uuid);
 CREATE TABLE product_options(id uuid PRIMARY KEY,product_id uuid,name text,is_available boolean,sort_order int);
 CREATE FUNCTION store_catalogue_is_browsable(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT approved FROM stores WHERE id=$1 $$;
 CREATE FUNCTION quick_tab_product_is_live(products) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
 INSERT INTO users VALUES('${id(10)}');INSERT INTO stores(id) VALUES('${id(20)}');
 INSERT INTO products(id,store_id,name) VALUES('${id(1)}','${id(20)}','Mackerel'),('${id(2)}','${id(20)}','Mackerel fillets');`);
 sql(readFileSync(new URL('../migrations/20261203120000_customer_localization.sql',import.meta.url),'utf8'));
 sql(save([record()]));
 sql(assert(`(SELECT count(*) FROM localization_search_terms)=2`,'Search aliases missing'));
 for(const term of ['Bangude','ಬಂಗುಡೆ','Mackerel'])sql(assert(`EXISTS(SELECT 1 FROM search_customer_product_matches(ARRAY['${id(20)}'::uuid],'${term}') WHERE id='${id(1)}')`,'Regional search missed product'));
 sql(assert(`jsonb_array_length(published_localization_content('kn','[{"entity":"product","entityId":"${id(1)}"}]'))=1`,'Closed store hid public translation'));
 reject(save([record({expectedRevision:0})]));
 reject(save([record({locale:'tcy'})]));
 sql(save([record({locale:'tcy',nativeReviewed:true})]));
 sql(assert(`(SELECT count(*) FROM localization_translations WHERE locale='tcy')=1`,'Reviewed Tulu missing'));
 reject(save([record({entityId:id(2),source:{name:'Mackerel fillets'}}),record({expectedRevision:0})]));
 sql(assert(`NOT EXISTS(SELECT 1 FROM localization_translations WHERE entity_id='${id(2)}')`,'Batch failed to roll back'));
 sql(`UPDATE products SET name='Updated fish' WHERE id='${id(1)}';`);
 sql(assert(`NOT localization_product_match('${id(1)}','ಬಂಗುಡೆ')`,'Stale translation still searchable'));
 sql(`UPDATE products SET approval_status='pending' WHERE id='${id(1)}';`);
 sql(assert(`published_localization_content('kn','[{"entity":"product","entityId":"${id(1)}"}]')='[]'::jsonb`,'Unapproved product exposed'));
 sql(assert(`(SELECT price=99 AND original_price=120 FROM products WHERE id='${id(1)}')`,'Translation changed money'));
 sql(assert(`NOT has_table_privilege('anon','localization_translations','SELECT') AND NOT has_table_privilege('authenticated','customer_language_preferences','UPDATE') AND NOT has_function_privilege('authenticated','save_localization_batch(text,jsonb)','EXECUTE')`,'Localization permissions leaked'));
 sql(assert(`(SELECT count(*) FROM localization_audit)=2`,'Audit count incorrect'));
 reject("SELECT save_localization_dictionary('reviewer','fish','mackerel','tcy',false)");
 console.log('Localization DB: aliases, closed stores, source freshness, Tulu review, revision conflicts, atomic rollback, access controls, audit and unchanged prices passed.');
}catch(error){console.error(error.stderr?.toString().slice(-2500)||error.message);process.exitCode=1;}
finally{if(started)run('pg_ctl',['-D',join(work,'data'),'-m','fast','-w','stop']);rmSync(work,{recursive:true,force:true});}
