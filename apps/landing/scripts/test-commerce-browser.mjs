// Requires the local Next server on port 3030 and the Playwright CLI skill.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {resolve} from 'node:path';
const cli=process.env.PLAYWRIGHT_CLI||resolve(homedir(),'.codex/skills/playwright/scripts/playwright_cli.sh');
const source=readFileSync(new URL('../tests/browser/checkout.mjs',import.meta.url),'utf8').replace('export default ','');
const run=args=>execFileSync(cli,['-s=web-commerce',...args],{encoding:'utf8',maxBuffer:8*1024*1024});
run(['open','http://localhost:3030/shop']);
for(const scenario of ['online','recovery','cod','laptop','live']){
 const output=run(['run-code',`async(page)=>await (${source})(page,${JSON.stringify(scenario)})`]);
 if(output.includes('### Error')){console.error(output.slice(0,2000));process.exitCode=1;break;}
 console.log(`${scenario}: passed`);
}
if(!process.exitCode){
 const header=readFileSync(new URL('../tests/browser/header.mjs',import.meta.url),'utf8').replace('export default ','');
 const output=run(['run-code',header]);
 if(output.includes('### Error')){console.error(output.slice(0,2000));process.exitCode=1;}else console.log('header and login: passed');
}
run(['close']);
