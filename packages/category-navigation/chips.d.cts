export interface CountedSubcategory {id:string;name:string;image_url?:string|null;products?:{count:number}[]}
export function eligibleFilterChips(rows:CountedSubcategory[],categoryName:string):{id:string;name:string;image_url:string|null;item_count:number}[];
