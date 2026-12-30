"use strict";
const {MAIN_HEADINGS,navigationText:text,navigationVisible:visible}=require('./settings.cjs');
Object.defineProperty(exports, "__esModule", { value: true });
exports.CATEGORY_PAGES = void 0;
exports.pageForProduct = pageForProduct;
exports.groupForProduct = groupForProduct;
exports.resolvePage = resolvePage;
exports.resolveGroup = resolveGroup;
exports.sidebarGroups = sidebarGroups;
exports.groupedDirectory = groupedDirectory;
exports.groupedMatches = groupedMatches;
exports.groupedProductPage = groupedProductPage;
exports.CATEGORY_PAGES = [
    { name: 'Fruits & Veg', section: 'Fresh', sources: ['Fruits & Vegetables'], groups: ['Daily Needs', 'Vegetables', 'Gourds', 'Leafy Greens', 'Roots', 'Fruits'] },
    { name: 'Meat & Fish', section: 'Fresh', sources: ['Meat, Poultry & Seafood'], groups: ['Chicken', 'Nati Kori', 'Fish', 'Prawns & Crab'] },
    { name: 'Dairy & Eggs', section: 'Fresh', sources: ['Dairy & Eggs', 'Bakery'], groups: ['Milk', 'Curd', 'Butter & Paneer', 'Eggs', 'Bread'] },
    { name: 'Rice, Atta & Dal', section: 'Kitchen Staples', sources: ['Rice, Atta & Flours', 'Dals & Pulses', 'Rava, Poha & Vermicelli'], groups: ['Rice', 'Atta', 'Flours', 'Dals', 'Rava & Poha'] },
    { name: 'Oil & Masala', section: 'Kitchen Staples', sources: ['Oil & Ghee', 'Masalas & Spices', 'Fish & Meat Masalas'], groups: ['Oil', 'Ghee', 'Powders', 'Whole Spices', 'Ready Masala', 'Fish Masala'] },
    { name: 'Cooking Needs', section: 'Kitchen Staples', sources: ['Salt, Sugar & Jaggery', 'Cooking Essentials', 'Pickles & Papad'], groups: ['Salt & Sugar', 'Pastes', 'Dry Fruits', 'Pickles'] },
    { name: 'Breakfast', section: 'Kitchen Staples', sources: ['Breakfast & Spreads'], groups: ['Ready to Eat', 'Mixes', 'Noodles', 'Spreads', 'Sauces'] },
    { name: 'Tea & Coffee', section: 'Snacks & Drinks', sources: ['Tea, Coffee & Health Drinks'], groups: ['Tea', 'Coffee', 'Health Drinks'] },
    // Ids come from the position here, so add new pages at the end.
    { name: 'Sweets', section: 'Snacks & Drinks', sources: ['Sweets'], groups: ['Burfi & Peda', 'Laddu', 'Mysore Pak', 'Halwa', 'Jalebi', 'Kaju', 'Other Sweets'] },
].map((p, index) => ({ ...p, id: `80000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    groups: p.groups.map((name, i) => ({ name, id: `81000000-0000-4000-8000-${String((index + 1) * 100 + i + 1).padStart(12, '0')}` })) }));
function pageForProduct(p) {
    if (p.category === 'Cooking Essentials' && /idli mix/i.test(p.name ?? ''))
        return exports.CATEGORY_PAGES.find(page => page.name === 'Breakfast');
    return exports.CATEGORY_PAGES.find(page => page.sources.includes(p.category));
}
function groupForProduct(p) {
    const n = p.name.toLowerCase(), sub = p.sub_categories?.name ?? '';
    if (p.category === 'Cooking Essentials' && /idli mix/.test(n))
        return 'Mixes';
    switch (p.category) {
        case 'Fruits & Vegetables': return { 'Daily Essentials': 'Daily Needs', 'Everyday Vegetables': 'Vegetables', 'Roots & Salad': 'Roots' }[sub] ?? (['Gourds', 'Leafy Greens', 'Fruits'].includes(sub) ? sub : 'Vegetables');
        case 'Meat, Poultry & Seafood': return ['Chicken', 'Nati Kori', 'Fish', 'Prawns & Crab'].includes(sub) ? sub : /nati kori/.test(n) ? 'Nati Kori' : /prawn|crab/.test(n) ? 'Prawns & Crab' : /chicken/.test(n) ? 'Chicken' : 'Fish';
        case 'Bakery': return 'Bread';
        case 'Dairy & Eggs': return /bread/.test(n) ? 'Bread' : /egg/.test(n) ? 'Eggs' : /curd|yogurt/.test(n) ? 'Curd' : /butter|paneer|cheese/.test(n) ? 'Butter & Paneer' : 'Milk';
        case 'Rice, Atta & Flours': return /ragi|flour|maida|besan/.test(n) ? 'Flours' : /atta/.test(n) ? 'Atta' : 'Rice';
        case 'Dals & Pulses': return 'Dals';
        case 'Rava, Poha & Vermicelli': return 'Rava & Poha';
        case 'Oil & Ghee': return /ghee/.test(n) ? 'Ghee' : 'Oil';
        case 'Fish & Meat Masalas': return 'Fish Masala';
        case 'Masalas & Spices': return sub === 'Whole Spices' ? 'Whole Spices' : sub === 'Ready Masalas' ? 'Ready Masala' : 'Powders';
        case 'Salt, Sugar & Jaggery': return 'Salt & Sugar';
        case 'Pickles & Papad': return 'Pickles';
        case 'Cooking Essentials': return /cashew|kaju|almond|badam|pista|raisin|anjeer|dried fig|tutti frutti/.test(n) ? 'Dry Fruits' : 'Pastes';
        case 'Breakfast & Spreads': return /noodle|pasta|pazzta|ramen|macaron|hakka|kimchi/.test(n) ? 'Noodles' : /mix|custard|flakes|chocos|oats/.test(n) ? 'Mixes' : /sauce|ketchup|soya/.test(n) ? 'Sauces' : /honey|jam|mayonnaise|spread/.test(n) ? 'Spreads' : 'Ready to Eat';
        case 'Tea, Coffee & Health Drinks': return /coffee|bru|cothas/.test(n) ? 'Coffee' : /horlicks|\bboost\b|health drink/.test(n) ? 'Health Drinks' : 'Tea';
        case 'Sweets': return exports.CATEGORY_PAGES.find(page => page.name === 'Sweets').groups.some(group => group.name === sub) ? sub : 'Other Sweets';
        default: return null;
    }
}
function resolvePage(id, products) {
    return exports.CATEGORY_PAGES.find(p => p.id === id || products.some(row => row.sub_categories.category_id === id && p.sources.includes(row.category)));
}
function resolveGroup(id, products) {
    for (const page of exports.CATEGORY_PAGES) {
        const group = page.groups.find(g => g.id === id || products.some(p => p.sub_categories.id === id && pageForProduct(p)?.id === page.id && groupForProduct(p) === g.name));
        if (group)
            return { page, group };
    }
    return undefined;
}
function sidebarGroups(page, products, copy={}) {
    return page.groups.map(group => {
        const rows = products.filter(p => pageForProduct(p)?.id === page.id && groupForProduct(p) === group.name);
        return { id: group.id, name: text(copy,'sidebar',group.id,'name',group.name), page_name: text(copy,'category',page.id,'name',page.name), page_image_url: pageImage(page, products,copy), image_url: text(copy,'sidebar',group.id,'image',rows.find(p => p.sub_categories.image_url)?.sub_categories.image_url ?? rows.find(p => p.image_url)?.image_url ?? null), item_count: rows.length, legacy_ids: [...new Set(rows.map(p => p.sub_categories.id))] };
    });
}
function pageImage(page, products,copy={}) { return text(copy,'category',page.id,'image',products.find(p => p.category === page.sources[0] && p.sub_categories.categories?.image_url)?.sub_categories.categories?.image_url ?? products.find(p => pageForProduct(p)?.id === page.id && p.image_url)?.image_url ?? null); }
function groupedDirectory(products,copy={}) {
    return MAIN_HEADINGS.map(main => ({ id: main.id, name:text(copy,'main',main.id,'name',main.name), show_on_home:visible(copy,'main',main.id), categories: exports.CATEGORY_PAGES.filter(p => p.section === main.name).map(page => ({ id: page.id, name: text(copy,'category',page.id,'name',page.name), source_categories:page.sources, image_url: pageImage(page, products,copy), show_on_home:visible(copy,'category',page.id,products.some(p => pageForProduct(p)?.id === page.id && (p.sub_categories.categories?.show_on_home ?? true))) })) }));
}
function groupedMatches(products, pageId, groupName) { return products.filter(p => pageForProduct(p)?.id === pageId && (!groupName || groupForProduct(p) === groupName)); }
function groupedProductPage(products, filter, after, limit) {
    const score = (p) => filter.sort === 'price-low' ? -Number(p.price) : filter.sort === 'price-high' ? Number(p.price) : filter.sort === 'discount' && Number(p.original_price) > Number(p.price) ? (Number(p.original_price) - Number(p.price)) / Number(p.original_price) : 0;
    return products.filter(p => (!filter.type || p.category.toLowerCase() === filter.type) && (!filter.brand || p.brand_name === filter.brand) && (!filter.veg || p.is_veg) && (!filter.deals || Number(p.original_price) > Number(p.price)))
        .map(p => ({ id: p.id, score: score(p) })).filter(p => !after || p.score < after.score || (p.score === after.score && p.id < after.id)).sort((a, b) => b.score - a.score || b.id.localeCompare(a.id)).slice(0, limit);
}
