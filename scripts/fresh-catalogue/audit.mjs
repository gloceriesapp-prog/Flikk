import { readFile, writeFile } from 'node:fs/promises';
import { matchCandidates } from './match.mjs';
import { runtimeDatabase, checked } from './runtime.mjs';
const manifest = JSON.parse(await readFile(new URL('../../packages/fresh-catalogue/catalogue.json', import.meta.url)));
const db = await runtimeDatabase();
const products = [];
for (let start = 0; ; start += 500) {
  const rows = checked(await db.from('products').select('id,name,unit,price,original_price,category,sub_category_id,image_url,stock_quantity,stock_tracking_enabled,quick_tab_key,approval_status,product_variants(id,unit_type,quantity,price,original_price,is_default,stock_quantity),stores(id,name),sub_categories(id,name,categories(id,name))').order('id').range(start, start + 499), 'Read products');
  products.push(...rows);
  if (rows.length < 500) break;
  if (start > 10000) throw new Error('Catalogue exceeds audit bound.');
}
const categories = checked(await db.from('categories').select('id,name,sub_categories(id,name,sort_order,image_url)').order('name'), 'Read categories');
const content = checked(await db.from('home_content').select('tab_key,home_tab_id,revision,content').eq('tab_key', 'fresh').single(), 'Read Fresh content');
const allItems = [...manifest.groups.flatMap(group => group.items), manifest.fruitMove];
const matches = allItems.map(item => ({ name: item.name, unit: item.unit, price: item.price, candidates: matchCandidates(item, products).map(product => ({ id: product.id, name: product.name, unit: product.unit, store: product.stores?.name, storeId: product.stores?.id, category: product.category, subcategory: product.sub_categories?.name, variants: product.product_variants })) }));
await writeFile('/private/tmp/fresh-catalogue-audit.json', JSON.stringify({ products, categories, content, matches }, null, 2), { mode: 0o600 });
console.log(JSON.stringify({ project: 'Mumbai verified', totalProducts: products.length, matched: matches.filter(item => item.candidates.length).length, unmatched: matches.filter(item => !item.candidates.length).map(item => item.name), freshRevision: content.revision, audit: '/private/tmp/fresh-catalogue-audit.json' }));
