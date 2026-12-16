import type { ApiProduct } from '../../../api/products';

export interface CollectionCategory { id: string; label: string; imageUrl?: string; parentId?: string; legacyIds?:string[] }
export function collectionSidebar(products: ApiProduct[], categories: CollectionCategory[], allowedIds: string[]) {
  const present = new Set(products.map(product => product.sub_category_id));
  const allowed = new Set(allowedIds);
  return categories.filter(category => [category.id,...(category.legacyIds??[])].some(id=>allowed.size?allowed.has(id):present.has(id)));
}
export function filterCollectionCategory(products: ApiProduct[], selectedId: string,categories:CollectionCategory[]=[]) {
  const ids=new Set([selectedId,...(categories.find(c=>c.id===selectedId)?.legacyIds??[])]);
  return selectedId === 'all' ? products : products.filter(product => product.sub_category_id!=null&&ids.has(product.sub_category_id));
}

export function catalogueParent(categories: CollectionCategory[]): string | undefined {
  const parents = [...new Set(categories.map(category => category.parentId).filter((id): id is string => Boolean(id)))];
  return parents.length === 1 ? parents[0] : undefined;
}
