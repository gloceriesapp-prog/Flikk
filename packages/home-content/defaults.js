import { createPremiumSections } from './premiumSections.js';
import { createSection, createItem, createSelection as selection } from './model.js';
import { createFestivalSections } from './festival.js';

const terms = (text) =>
  text
    .split(',')
    .map((term) => term.trim())
    .filter(Boolean);
const section = (kind, id, title, includes = '', overrides = {}) => ({
  ...createSection(kind, id, title),
  selection: { ...selection(), includeTerms: terms(includes) },
  ...overrides,
});
const item = (id, title, includes, backgroundColor = '#EEF4E5') => ({
  ...createItem(id, title),
  backgroundColor,
  selection: { ...selection(), includeTerms: terms(includes) },
});
const vegetables =
  'onion,tomato,potato,brinjal,eggplant,carrot,beans,peas,cauliflower,cabbage,capsicum,okra,bhindi,gourd,beetroot';
const fruits =
  'banana,apple,orange,mango,grapes,papaya,pineapple,watermelon,pomegranate,guava,pear,lemon,lime';
const herbs = 'coriander,cilantro,mint,pudina,curry leaves,basil,parsley,dill,rosemary,thyme';
const regional =
  'snack,chips,murukku,chakli,chakkuli,kodubale,namkeen,mixture,sev,chivda,sweet,mithai,laddu,laddoo,barfi,burfi,halwa,mysore pak,peda,chikki,pickle,achar,masala,spice,jaggery,coconut oil,rice,atta,dal,juice,kokum,kashaya';
const imageBase = 'https://cdnfpaolzkpqetmmpyzh.supabase.co/storage/v1/object/public/Images/';
const footer = () =>
  section('footer', 'brand-footer', 'Gloceries', '', {
    subtitle: 'Made with ♥ in Udupi (Tulunadu), India',
  });
export const DEFAULT_CONTENT = {
  grocery: {
    schemaVersion: 1,
    tabTitle: 'Grocery',
    enabled: true,
    sections: [
      section('categories', 'shop-by-category', '', '', {
        layout: 'grid',
        columns: 4,
        limit: 12,
        items: [
          item('fruits', 'Fresh fruits', fruits),
          item('vegetables', 'Fresh vegetables', vegetables),
          item('exotics', 'Cuts & exotics', 'broccoli,zucchini,avocado,kiwi,mushroom'),
          item('herbs', 'Herbs & spice mix', herbs + ',masala,spice'),
          item('dairy', 'Dairy & plant-based', 'milk,curd,yogurt,paneer,cheese,butter'),
          item('meat', 'Meat, eggs & fish', 'meat,eggs,fish,chicken'),
          item('organic', 'Healthy & organic', 'organic,oats,millet'),
          item('bread', 'Breads & batters', 'bread,batter'),
        ],
      }),
      section(
        'products',
        'best-sellers',
        'Your everyday essentials',
        'rice,atta,dal,oil,milk,bread,eggs,salt,sugar,masala',
      ),
      section('banner', 'grocery-poster', 'Stock up on essentials', '', {
        backgroundColor: '#EAF3DF',
        buttonEnabled: true,
      }),
      section('products', 'grocery-offers', 'Savings on your staples', '', {
        selection: { ...selection(), discountedOnly: true },
      }),
      section('stores', 'shops-you-know', 'From shops you know', '', {
        limit: 4,
        buttonEnabled: true,
        buttonLabel: 'View store',
      }),
      section(
        'products',
        'kitchen-essentials',
        'Kitchen Essentials',
        'rice,atta,flour,dal,pulses,lentils,oil,salt,sugar,masala',
        { layout: 'grid', limit: 3, buttonEnabled: true },
      ),
      section(
        'products',
        'breakfast-essentials',
        'Breakfast Essentials',
        'milk,bread,eggs,oats,poha,batter,spread',
        { layout: 'grid', limit: 3, buttonEnabled: true },
      ),
      section(
        'products',
        'snacks-and-drinks',
        'Snacks & Drinks',
        'biscuit,namkeen,chips,juice,drink,beverage',
        { layout: 'grid', limit: 6, buttonEnabled: true },
      ),
      section('brands', 'local-brands', 'Brands from around here', '', {
        layout: 'grid',
        limit: 3,
      }),
      section(
        'products',
        'pickles-sauces-spreads',
        'Pickles, Sauces & Spreads',
        'pickle,sauce,spread,chutney,ketchup',
      ),
      footer(),
    ],
  },
  fresh: {
    schemaVersion: 1,
    tabTitle: 'Fruit & Veg',
    enabled: true,
    sections: [...createPremiumSections('fresh'), footer()],
  },
  regional: {
    schemaVersion: 1,
    tabTitle: 'Regional',
    enabled: true,
    sections: [
      section('categories', 'shop-by-category', 'Shop by category', '', {
        layout: 'grid',
        limit: 6,
        items: [
          item(
            'snacks',
            'Local Snacks',
            'chips,murukku,chakli,chakkuli,kodubale,namkeen,mixture,sev,chivda,snack',
            '#FFF0DD',
          ),
          item(
            'sweets',
            'Sweets',
            'sweet,mithai,laddu,laddoo,barfi,burfi,halwa,mysore pak,peda,chikki',
            '#FBE8ED',
          ),
          item(
            'pantry-staples',
            'Pantry Staples',
            'rice,atta,flour,dal,pulses,lentils,grain,coconut oil,jaggery,salt,sugar,poha,rava',
            '#F5EDD9',
          ),
          item(
            'spice-mixes',
            'Spice Mixes',
            'masala,spice mix,sambar powder,rasam powder,chutney powder,chutney pudi,curry powder',
            '#F9E7D9',
          ),
          item(
            'drinks',
            'Drinks',
            'juice,drink,coconut water,buttermilk,lassi,kokum,kashaya,sherbet',
            '#E7F1EE',
          ),
          item('pickles', 'Pickles', 'pickle,achar,achaar,uppinakayi,thokku', '#EBEEDB'),
        ],
      }),
      section('products', 'district-favourites', 'Your district’s favourites', regional),
      section('banner', 'regional-brand-banner', '', '', {
        imageUrl: imageBase + 'regional-brand.png',
        imageAspectRatio: 1.5,
        imageFade: true,
      }),
      section('brands', 'brands-around-here', 'Brands from around here', '', {
        layout: 'grid',
        limit: 3,
      }),
      section('stores', 'nearby-shops', 'From nearby shops', regional, {
        limit: 4,
        buttonEnabled: true,
        buttonLabel: 'View store',
      }),
      section('products', 'something-new', 'Something new to try', '', {
        selection: { ...selection(), mode: 'manual' },
      }),
      section('products', 'local-offers', 'Deals from around here', regional, {
        layout: 'grid',
        limit: 6,
        selection: { ...selection(), includeTerms: terms(regional), discountedOnly: true },
      }),
      section('hero', 'coconut-oil', 'Rooted in Our\nCoast', 'coconut oil', {
        backgroundColor: '#F3EBD9',
        imageUrl: imageBase + 'update-regional.png',
        imageAspectRatio: 3,
        imageFade: true,
        limit: 4,
        buttonEnabled: true,
        buttonLabel: 'Explore coconut oils',
      }),
      section('products', 'all-district-products', 'All district products', regional, {
        layout: 'grid',
        limit: 9,
      }),
      footer(),
    ],
  },
  festivals: {
    schemaVersion: 1,
    tabTitle: 'Festivals',
    enabled: true,
    sections: [
      section('festival', 'festival-shelf', 'Festival picks', ''),
      ...createFestivalSections(),
      footer(),
    ],
  },
  meat: {
    schemaVersion: 1,
    tabTitle: 'Meat',
    enabled: true,
    sections: [...createPremiumSections('meat'), footer()],
  },
};
DEFAULT_CONTENT.regional.sections.find((s) => s.id === 'coconut-oil').selection.excludeTerms =
  terms('hair,skin,body,massage,cosmetic,shampoo,conditioner');
