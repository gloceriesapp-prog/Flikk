import type { Product } from '../src/screens/home/products/types';
export const parivarProducts: Product[] = [
 ['mysore','Special Mysore Pak',820],['kaju','Kaju Barfi',1400],['laddu','Mothi Laddu',580],
 ['rasmalai','Rasmalai',45],['peda','Kesar Peda',700],['rasgulla','Rasgulla',45],['namkeen','Kara Boondi',400],
].map(([id,name,price]) => ({id:String(id),name:String(name),price:Number(price),weight:'1 kg',localName:'',rating:0,ratingCount:'',imageSeed:String(id),imageUrl:'https://images.gloceries.com/products/test.webp',isAvailable:false,availableQuantity:0,storeId:'shop',defaultVariantId:'pack-'+id}));
