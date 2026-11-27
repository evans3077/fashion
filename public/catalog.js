export const ALLOWED_HOST = 'nike-makknzjs.myshopify.com';
export const ASSETS_BASE = 'https://reel-ref-try-the-look.vercel.app/assets/';

export const ORDER_RANKS = {
  footwear: 1,
  bottoms: 2,
  tee: 3,
  knit: 4,
  headwear: 5,
};

export const LOOK_PIN_SPECS = [
  // Look 1: The City Edit (model-1) — Shoes -> Denim -> Inner Tee -> Charcoal Knit
  [
    { num: 1, id: 'tatum-5-orbit-copy', x: 43, y: 93 },
    { num: 2, id: 'relaxed-wash-denim', x: 47, y: 67 },
    { num: 3, id: 'tshirt', x: 47, y: 45 },
    { num: 4, id: 'sweatshirt', x: 44, y: 27 },
  ],
  // Look 2: Gallery Opening (model-5) — Shoes -> Faded Denim -> White Boxy Tee
  [
    { num: 1, id: 'tatum-5-orbit', x: 64, y: 94 },
    { num: 2, id: 'charcoal-wide-trousers', x: 46, y: 67 },
    { num: 3, id: 'tshirt', x: 49, y: 29 },
  ],
  // Look 3: Gallery Atelier (model-4) — Shoes -> Espresso Trousers -> Inner Tee -> Olive Rib Knit
  [
    { num: 1, id: 'tatum-5-orbit', x: 42, y: 93 },
    { num: 2, id: 'wide-espresso-trousers', x: 46, y: 67 },
    { num: 3, id: 'tshirt', x: 36, y: 47 },
    { num: 4, id: 'sweatshirt-plus', x: 46, y: 30 },
  ],
  // Look 4: Studio Day (model-6) — Shoes -> Light Wash Denim -> Black Boxy Tee
  [
    { num: 1, id: 'tatum-5-orbit-copy', x: 40, y: 92 },
    { num: 2, id: 'relaxed-wash-denim', x: 53, y: 67 },
    { num: 3, id: 'tshirt', x: 51, y: 28 },
  ],
  // Look 5: Studio Study (model-3) — Shoes -> Charcoal Trousers -> Inner Tee -> Russet Crewneck
  [
    { num: 1, id: 'tatum-5-orbit', x: 44, y: 94 },
    { num: 2, id: 'charcoal-wide-trousers', x: 47, y: 68 },
    { num: 3, id: 'tshirt', x: 51, y: 47 },
    { num: 4, id: 'sweatshirt', x: 50, y: 28 },
  ],
  // Look 6: Monochrome Edit (model-2) — Shoes -> Pale Wash Denim -> Inner Tee -> Heather Sweatshirt
  [
    { num: 1, id: 'air-jordan-12-retro-copy', x: 39, y: 93 },
    { num: 2, id: 'relaxed-wash-denim', x: 50, y: 68 },
    { num: 3, id: 'tshirt', x: 52, y: 49 },
    { num: 4, id: 'hoodie', x: 49, y: 29 },
  ],
];

export const CATALOG_DATA = {
  source: 'https://nike-makknzjs.myshopify.com/pages/runway',
  looks: [
    {
      name: 'The City Edit',
      description: 'Grey runners, wide blue denim, base tee, and a charcoal knit.',
      image: `${ASSETS_BASE}original-look-1.webp`,
      products: ['tatum-5-orbit-copy', 'relaxed-wash-denim', 'tshirt', 'sweatshirt'],
    },
    {
      name: 'Gallery Opening',
      description: 'Low sneakers, faded slate denim, and a crisp boxy tee.',
      image: `${ASSETS_BASE}original-look-5.webp`,
      products: ['tatum-5-orbit', 'charcoal-wide-trousers', 'tshirt'],
    },
    {
      name: 'Gallery Atelier',
      description: 'Earth suede footwear, espresso trousers, and olive rib knitwear.',
      image: `${ASSETS_BASE}original-look-4.webp`,
      products: ['tatum-5-orbit', 'wide-espresso-trousers', 'tshirt', 'sweatshirt-plus'],
    },
    {
      name: 'Studio Day',
      description: 'Crisp white sneakers, light-wash wide denim, and a black boxy tee.',
      image: `${ASSETS_BASE}original-look-6.webp`,
      products: ['tatum-5-orbit-copy', 'relaxed-wash-denim', 'tshirt'],
    },
    {
      name: 'Studio Study',
      description: 'Matte footwear, charcoal wide trousers, base tee, and russet knit.',
      image: `${ASSETS_BASE}original-look-3.webp`,
      products: ['tatum-5-orbit', 'charcoal-wide-trousers', 'tshirt', 'sweatshirt'],
    },
    {
      name: 'Monochrome Edit',
      description: 'Court sneakers, pale wash denim, layered tee, and grey fleece.',
      image: `${ASSETS_BASE}original-look-2.webp`,
      products: ['air-jordan-12-retro-copy', 'relaxed-wash-denim', 'tshirt', 'hoodie'],
    },
  ],
  items: [
    // 01. Footwear
    {
      id: 'tatum-5-orbit-copy',
      name: 'Air Jordan 12 Retro',
      brand: 'Nikey | Password: 1',
      type: 'From the original lookbook',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015167025457, a: true, o: ['40'] },
        { id: 57015167058225, a: true, o: ['41'] },
        { id: 57015167090993, a: true, o: ['42'] },
        { id: 57015167123761, a: true, o: ['43'] },
        { id: 57015167156529, a: true, o: ['44'] },
        { id: 57015167189297, a: true, o: ['45'] },
        { id: 57015167222065, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit-copy',
    },
    {
      id: 'tatum-5-orbit',
      name: 'Tatum 5 Orbit',
      brand: 'Nikey | Password: 1',
      type: 'From the original lookbook',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015166730545, a: true, o: ['40'] },
        { id: 57015166763313, a: true, o: ['41'] },
        { id: 57015166796081, a: true, o: ['42'] },
        { id: 57015166828849, a: true, o: ['43'] },
        { id: 57015166861617, a: true, o: ['44'] },
        { id: 57015166894385, a: true, o: ['45'] },
        { id: 57015166927153, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tatum-5-orbit',
    },
    {
      id: 'air-jordan-12-retro-copy',
      name: 'Luka 5',
      brand: 'Nikey | Password: 1',
      type: 'From the original lookbook',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp`,
      sizes: ['40', '41', '42', '43', '44', '45', '46'],
      variants: [
        { id: 57015176364337, a: true, o: ['40'] },
        { id: 57015176397105, a: true, o: ['41'] },
        { id: 57015176429873, a: true, o: ['42'] },
        { id: 57015176462641, a: true, o: ['43'] },
        { id: 57015176495409, a: true, o: ['44'] },
        { id: 57015176528177, a: true, o: ['45'] },
        { id: 57015176560945, a: true, o: ['46'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/air-jordan-12-retro-copy',
    },

    // 02. Trousers & Denim
    {
      id: 'relaxed-wash-denim',
      name: 'Relaxed Wash Denim',
      brand: 'Nike Archive',
      type: 'Wide-leg selvedge twill',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-blue-wide-denim.jpg',
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100100001, a: true, o: ['28'] },
        { id: 57100100100002, a: true, o: ['30'] },
        { id: 57100100100003, a: true, o: ['32'] },
        { id: 57100100100004, a: true, o: ['34'] },
        { id: 57100100100005, a: true, o: ['36'] },
      ],
      url: '#collection',
    },
    {
      id: 'wide-espresso-trousers',
      name: 'Wide Espresso Trousers',
      brand: 'Nike Archive',
      type: 'Pleated brushed twill',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-espresso-trousers.jpg',
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100200001, a: true, o: ['28'] },
        { id: 57100100200002, a: true, o: ['30'] },
        { id: 57100100200003, a: true, o: ['32'] },
        { id: 57100100200004, a: true, o: ['34'] },
        { id: 57100100200005, a: true, o: ['36'] },
      ],
      url: '#collection',
    },
    {
      id: 'charcoal-wide-trousers',
      name: 'Charcoal Wide Trousers',
      brand: 'Nike Archive',
      type: 'Enzyme-washed slate cotton',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-charcoal-denim.jpg',
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100300001, a: true, o: ['28'] },
        { id: 57100100300002, a: true, o: ['30'] },
        { id: 57100100300003, a: true, o: ['32'] },
        { id: 57100100300004, a: true, o: ['34'] },
        { id: 57100100300005, a: true, o: ['36'] },
      ],
      url: '#collection',
    },

    // 03. T-Shirts
    {
      id: 'tshirt',
      name: 'Tshirt',
      brand: 'Nike',
      type: 'From the original lookbook',
      category: 'tee',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.tee,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-tshirt.webp`,
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56835911582001, a: true, o: ['S'] },
        { id: 56835911647537, a: true, o: ['M'] },
        { id: 56835911614769, a: true, o: ['L'] },
        { id: 56835911680305, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tshirt',
    },

    // 04. Sweatshirts & Hoodies
    {
      id: 'sweatshirt',
      name: 'Sweatshirt',
      brand: 'Nike',
      type: 'From the original lookbook',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt.webp`,
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56835806396721, a: true, o: ['S'] },
        { id: 56835806462257, a: true, o: ['M'] },
        { id: 56835806429489, a: true, o: ['L'] },
        { id: 56835806495025, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt',
    },
    {
      id: 'sweatshirt-plus',
      name: 'Sweatshirt Plus',
      brand: 'Nike',
      type: 'From the original lookbook',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt-plus.webp`,
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836143743281, a: true, o: ['S'] },
        { id: 56836143808817, a: true, o: ['M'] },
        { id: 56836143776049, a: true, o: ['L'] },
        { id: 56836143841585, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/sweatshirt-plus',
    },
    {
      id: 'hoodie-black',
      name: 'Hoodie Black',
      brand: 'Nike',
      type: 'From the original lookbook',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie-black.webp`,
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836251681073, a: true, o: ['S'] },
        { id: 56836251746609, a: true, o: ['M'] },
        { id: 56836251713841, a: true, o: ['L'] },
        { id: 56836251779377, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/hoodie-black',
    },
    {
      id: 'hoodie',
      name: 'Hoodie',
      brand: 'Nike',
      type: 'From the original lookbook',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie.webp`,
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836002185521, a: true, o: ['S'] },
        { id: 56836002251057, a: true, o: ['M'] },
        { id: 56836002218289, a: true, o: ['L'] },
        { id: 56836002283825, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/hoodie',
    },

    // 05. Headwear (Caps & Knit Marvin)
    {
      id: 'utility-twill-cap',
      name: 'Utility Twill Cap',
      brand: 'Nike Headwear',
      type: 'Washed 6-panel cotton',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 55,
      image: './assets/product-utility-cap.jpg',
      sizes: ['S/M', 'L/XL'],
      variants: [
        { id: 57100100400001, a: true, o: ['S/M'] },
        { id: 57100100400002, a: true, o: ['L/XL'] },
      ],
      url: '#collection',
    },
    {
      id: 'ribbed-knit-marvin',
      name: 'Ribbed Knit Marvin',
      brand: 'Nike Headwear',
      type: 'Heavy merino-cotton cuff beanie',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 65,
      image: './assets/product-knit-marvin.jpg',
      sizes: ['One Size'],
      variants: [{ id: 57100100500001, a: true, o: ['One Size'] }],
      url: '#collection',
    },
  ],
};

export function filterProductsByCategory(items, filterGroup) {
  if (!filterGroup || filterGroup === 'all') {
    return items.slice();
  }
  return items.filter((item) => item.filterGroup === filterGroup);
}

export function queryCollectionItems(items, { filterGroup = 'all', searchQuery = '', sortBy = 'featured' } = {}) {
  let result = filterProductsByCategory(items, filterGroup);

  const q = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';
  if (q) {
    result = result.filter((item) => {
      const hay = `${item.name} ${item.type || ''} ${item.brand || ''} ${item.category || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  if (sortBy === 'price-asc') {
    result.sort((a, b) => a.price - b.price || a.orderRank - b.orderRank);
  } else if (sortBy === 'price-desc') {
    result.sort((a, b) => b.price - a.price || a.orderRank - b.orderRank);
  } else if (sortBy === 'layer') {
    result.sort((a, b) => a.orderRank - b.orderRank);
  }

  return result;
}

export function computeBagTotals(entries, variantMap) {
  let count = 0;
  let subtotal = 0;
  for (const entry of entries) {
    if (!entry || !Number.isSafeInteger(entry.quantity) || entry.quantity < 1) continue;
    const found = variantMap.get(entry.id);
    if (!found) continue;
    count += entry.quantity;
    subtotal += found.item.price * entry.quantity;
  }
  return { count, subtotal };
}

export function computeLookBundlePricing(itemIds, items = CATALOG_DATA.items) {
  const byId = new Map(items.map((it) => [it.id, it]));
  let subtotal = 0;
  for (const id of itemIds) {
    const item = byId.get(id);
    if (!item) {
      throw new Error(`Unknown product id: ${id}`);
    }
    subtotal += item.price;
  }
  const bundleTotal = Math.round(subtotal * 0.9 * 100) / 100;
  return { subtotal, bundleTotal };
}

export function validateLookOrdering(looks = CATALOG_DATA.looks, items = CATALOG_DATA.items) {
  const byId = new Map(items.map((it) => [it.id, it]));
  for (const look of looks) {
    let prevRank = 0;
    for (let i = 0; i < look.products.length; i++) {
      const product = byId.get(look.products[i]);
      if (!product) {
        return { ok: false, reason: `Missing product ${look.products[i]} in look ${look.name}` };
      }
      if (i === 0 && product.orderRank !== ORDER_RANKS.footwear) {
        return { ok: false, reason: `Look ${look.name} item #1 must be footwear, found ${product.name}` };
      }
      if (i === 1 && product.orderRank !== ORDER_RANKS.bottoms) {
        return { ok: false, reason: `Look ${look.name} item #2 must be trousers/denim, found ${product.name}` };
      }
      if (product.orderRank <= prevRank) {
        return { ok: false, reason: `Look ${look.name} orderRank did not increase at ${product.name}` };
      }
      prevRank = product.orderRank;
    }
  }
  return { ok: true };
}

