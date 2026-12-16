function namedChip(category,name) {
 const n=name.toLowerCase();
 switch(category){
 case 'Rice, Atta & Flours':return /ragi|flour|maida|besan/.test(n)?'Flours':/atta/.test(n)?'Atta':'Rice';
 case 'Oil & Ghee':return /ghee/.test(n)?'Ghee':/coconut/.test(n)?'Coconut Oil':'Cooking Oil';
 case 'Masalas & Spices':return /sambar|rasam|bisibele|bisi.*bele/.test(n)?'Ready Masalas':/cardamom|elakki|whole|grinder/.test(n)||(!/powder/.test(n)&&/jeera|mustard|methi|byadagi/.test(n))?'Whole Spices':'Powders';
 case 'Dairy & Eggs':return /egg/.test(n)?'Eggs':/curd|yogurt/.test(n)?'Curd':/butter|paneer|cheese/.test(n)?'Butter & Paneer':'Milk';
 case 'Pickles & Papad':return /papad|happala/.test(n)?'Papad':'Pickles';
 case 'Tea, Coffee & Health Drinks':return /boost|horlicks/.test(n)?'Health Drinks':/coffee|bru|cothas/.test(n)?'Coffee':'Tea';
 default:return null;
 }
}
module.exports={namedChip};
