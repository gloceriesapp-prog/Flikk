export interface RequestedItem { code:string; name:string; unit:string|null; price:number|null; aliases?:string[]; needsUnitReview?:boolean }
export interface CatalogueProduct { id:string; name:string; unit:string; price?:number; imageUrl?:string|null; variants?:{quantity:number;unitType:string}[] }
export function itemReadiness<T extends CatalogueProduct>(item:RequestedItem,products:T[]):{matches:T[];reasons:string[];ready:boolean};
export function samePack(a:string|null,b:string|null):boolean;
