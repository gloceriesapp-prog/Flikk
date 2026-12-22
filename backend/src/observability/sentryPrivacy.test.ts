import { expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({init:vi.fn()}));
vi.mock('@sentry/node',()=>({init:m.init}));
import { initSentry, scrub } from './sentry.js';
it('removes unstructured provider secrets and payment/customer contexts from telemetry',()=>{
 vi.stubEnv('SENTRY_DSN','https://public@example.test/1');initSentry('api');
 const filter=m.init.mock.calls[0][0].beforeSend;
 const result=filter({logentry:{message:'private'},fingerprint:['private'],message:'secret value',request:{headers:{authorization:'private'}},user:{email:'customer@example.test'},extra:{token:'private'},contexts:{card:{cvv:'123'}},breadcrumbs:[{message:'private'}],exception:{values:[{value:'unrecognisable-private-value',mechanism:{data:{token:'private'}},stacktrace:{frames:[{filename:'file.ts?token=private',vars:{secret:'private'}}]}}]}});
 expect(JSON.stringify(result)).not.toMatch(/private|customer@example|cvv/);expect(result.tags).toEqual({role:'api'});
});
it('scrubs credential-shaped values used in other diagnostics',()=>{expect(scrub('Authorization=Bearer abcdef.123456 password=unsafe')).not.toContain('unsafe');});
