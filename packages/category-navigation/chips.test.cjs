const {test}=require('node:test');const assert=require('node:assert/strict');
const {eligibleFilterChips}=require('./chips.cjs');
const row=(name,count)=>({id:name,name,products:[{count}]});
test('requires eight products across the whole category, and three within a chip',()=>{
 assert.deepEqual(eligibleFilterChips([row('Rice',3),row('Atta',4)],'Staples'),[]);
 assert.deepEqual(eligibleFilterChips([row('Rice',3),row('Atta',4),row('Flours',1)],'Staples').map(r=>r.name),['Rice','Atta']);
});
test('never exposes General, All or internal category-assignment rows as chips',()=>{
 assert.deepEqual(eligibleFilterChips([row('General',10),row('All',5),row('Bakery',5)],'Bakery'),[]);
});
test('declines a truncated count set rather than showing misleading chips',()=>{
 assert.deepEqual(eligibleFilterChips(Array.from({length:101},(_,i)=>row(String(i),3)),'Category'),[]);
});
