export interface CategoryPage {id:string;name:string;section:string;sources:string[];groups:{id:string;name:string}[]}
export interface PageProduct {id:string;name:string;category:string;price:number;original_price:number|null;is_veg:boolean|null;brand_name:string|null;image_url:string|null;sub_categories:{id:string;name:string;category_id:string;image_url?:string|null;categories?:{image_url:string|null;show_on_home:boolean}}}
export interface SidebarGroup {id:string;name:string;page_name:string;page_image_url:string|null;image_url:string|null;item_count:number;legacy_ids:string[]}
export interface NavigationSection {id:string;name:string;show_on_home:boolean;categories:{id:string;name:string;source_categories:string[];image_url:string|null;show_on_home:boolean}[]}
export const CATEGORY_PAGES:CategoryPage[];
export function pageForProduct(p:Pick<PageProduct,'category'> & {name?:string}):CategoryPage|undefined;
export function groupForProduct(p:Pick<PageProduct,'category'|'name'> & {sub_categories?:{name:string}}):string|null;
export function resolvePage(id:string,products:PageProduct[]):CategoryPage|undefined;
export function resolveGroup(id:string,products:PageProduct[]):{page:CategoryPage;group:{id:string;name:string}}|undefined;
export function sidebarGroups(page:CategoryPage,products:PageProduct[],copy?:Record<string,unknown>):SidebarGroup[];
export function groupedDirectory(products:PageProduct[],copy?:Record<string,unknown>):NavigationSection[];
export function groupedMatches(products:PageProduct[],pageId:string,groupName?:string):PageProduct[];
export function groupedProductPage(products:PageProduct[],filter:{type:string;brand:string;veg:boolean;deals:boolean;sort:string},after:{id:string;score:number}|null,limit:number):{id:string;score:number}[];
