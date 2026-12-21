export const normalizeName = name => name.toLowerCase().split('(')[0].replace(/[^a-z0-9]/g, '');
const extraAliases = {
 'Amaranth Leaves': ['Organic Fresh Amaranth Leaves'],
 'Lady Finger (Okra)': ["Lady's finger"],
 'Fresh Peeled Green Peas': ['Green peas'],
 'Green Capsicum': ['Capsicum'],
 'Green Cucumber': ['Cucumber'],
 'Elephant Foot Yam': ['Elephant Foot Yam Suvarna Gadde'],
};
export function matchCandidates(item, products) {
 const names = [item.name, ...item.aliases, ...(extraAliases[item.name] ?? [])].map(normalizeName);
 return products.filter(product => ['Fresh Vegetables', 'Fresh Fruits', 'Village Fresh'].includes(product.category) && names.includes(normalizeName(product.name)));
}
