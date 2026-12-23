import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const raw=process.env.DATABASE_URL??process.env.SUPABASE_DB_URL;
if(!raw)throw Error('Database connection is not configured. No migration applied.');
const url=new URL(raw);
if(!url.hostname.includes('xzaldrqsrvwmxntgrvgc')&&!decodeURIComponent(url.username).includes('xzaldrqsrvwmxntgrvgc'))throw Error('Mumbai SQL connection verification failed.');
const file='20261215090000_customer_catalogue_scope.sql';
const sql=await readFile(new URL('../../backend/migrations/'+file,import.meta.url),'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const env={...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:url.pathname.slice(1),PGSSLMODE:'verify-full',PGSSLROOTCERT:'system',PGCONNECT_TIMEOUT:'10'};
function psql(input){
 const r=spawnSync('psql',['-X','-q','-At','-v','ON_ERROR_STOP=1'],{input,encoding:'utf8',env,timeout:90000});
 if(r.error||r.status!==0){
  // Sanitise database diagnostics: never forward a connection URI or config.
  const lines=(r.stderr??'').split('\n').filter(l=>/ERROR:|DETAIL:|HINT:/.test(l)&&!/[a-z]+:\/\//i.test(l));
  throw Error('Catalogue migration failed. '+lines.slice(0,3).join(' '));
 }
 return r.stdout.trim();
}
const ledger=psql("SELECT to_regclass('ops.applied_migrations') IS NOT NULL;");
if(ledger!=='t')throw Error('Migration ledger is not available; review database baseline before applying.');
const previous=psql(`SELECT sha256 FROM ops.applied_migrations WHERE file='${file}';`);
if(previous&&previous!==hash)throw Error('Migration checksum mismatch; no changes made.');
if(previous){console.log('Customer catalogue scope migration already verified.');}else{
 // The SQL migration owns one transaction. Append its ledger write before
 // COMMIT so a failure never leaves applied DDL without an applied record.
 const tracked=sql.replace(/COMMIT;\s*$/,`INSERT INTO ops.applied_migrations(file,sha256) VALUES('${file}','${hash}');\nCOMMIT;\n`);
 psql(tracked);console.log('Customer catalogue scope schema applied; publication remains off.');
}
