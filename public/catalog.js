export const ALLOWED_HOST = 'nike-makknzjs.myshopify.com';
export const ASSETS_BASE = 'https://reel-ref-try-the-look.vercel.app/assets/';
export const FREE_SHIPPING_THRESHOLD = 250;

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

export const WOMEN_LOOK_PIN_SPECS = [
  // Women Look 1: Tailored Atelier
  [
    { num: 1, id: 'w-espresso-loafers', x: 68, y: 90 },
    { num: 2, id: 'w-cream-trousers', x: 56, y: 65 },
    { num: 3, id: 'w-ivory-ribbed-tank', x: 49, y: 31 },
    { num: 4, id: 'w-charcoal-blazer', x: 68, y: 26 },
  ],
  // Women Look 2: SoHo Minimal
  [
    { num: 1, id: 'w-court-sneakers', x: 64, y: 85 },
    { num: 2, id: 'w-relaxed-denim', x: 55, y: 63 },
    { num: 3, id: 'w-boxy-black-tee', x: 51, y: 33 },
  ],
  // Women Look 3: Gallery Drape
  [
    { num: 1, id: 'w-ankle-boots', x: 65, y: 89 },
    { num: 2, id: 'w-satin-maxi-skirt', x: 52, y: 62 },
    { num: 3, id: 'w-ivory-ribbed-tank', x: 50, y: 31 },
    { num: 4, id: 'w-oatmeal-cardigan', x: 66, y: 26 },
  ],
  // Women Look 4: Studio Trench
  [
    { num: 1, id: 'w-court-sneakers', x: 73, y: 88 },
    { num: 2, id: 'w-cream-trousers', x: 62, y: 74 },
    { num: 3, id: 'w-ivory-ribbed-tank', x: 50, y: 34 },
    { num: 4, id: 'w-olive-trench', x: 37, y: 29 },
  ],
  // Women Look 5: Cashmere Study
  [
    { num: 1, id: 'w-espresso-loafers', x: 66, y: 89 },
    { num: 2, id: 'w-charcoal-trousers', x: 55, y: 66 },
    { num: 3, id: 'w-ivory-ribbed-tank', x: 50, y: 48 },
    { num: 4, id: 'w-burgundy-merino-knit', x: 49, y: 31 },
  ],
  // Women Look 6: Monochrome Silk
  [
    { num: 1, id: 'w-ankle-boots', x: 66, y: 88 },
    { num: 2, id: 'w-relaxed-denim', x: 55, y: 66 },
    { num: 3, id: 'w-ivory-ribbed-tank', x: 50, y: 35 },
    { num: 4, id: 'w-oatmeal-cardigan', x: 61, y: 30 },
  ],
];

export const LOOKBOOK_EDITS = [
  {
    id: 'women-travertine',
    gender: 'women',
    eyebrow: 'Women’s Capsule · Travertine Gallery',
    title: 'Architectural Trench & Cream Tailoring',
    caption: 'Fluid gabardine over wide wool drape, anchored by espresso leather loafers and pebbled shoulder leather.',
    image: '/src/assets/images/lookbook_women_campaign_1795791237395.jpg',
    alt: 'Editorial woman in olive-taupe trench coat, cream wide trousers, loafers, and leather shoulder tote walking in sunlit gallery',
    hotspots: [
      { num: 1, id: 'w-olive-trench', x: 41, y: 38 },
      { num: 2, id: 'w-ivory-ribbed-tank', x: 54, y: 32 },
      { num: 3, id: 'w-taupe-tote', x: 38, y: 52 },
      { num: 4, id: 'w-cream-trousers', x: 49, y: 69 },
      { num: 5, id: 'w-espresso-loafers', x: 37, y: 88 },
    ],
  },
  {
    id: 'men-travertine',
    gender: 'men',
    eyebrow: 'Men’s Capsule · Stone Arcade',
    title: 'Heavy Rib Knitwear & Raw Indigo',
    caption: 'Textured charcoal fisherman knit paired with wide-leg selvedge denim and suede court footwear.',
    image: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
    alt: 'Editorial man standing beside travertine column wearing charcoal ribbed knit sweater, indigo wide-leg denim, and tan suede sneakers',
    hotspots: [
      { num: 1, id: 'sweatshirt', x: 53, y: 39 },
      { num: 2, id: 'relaxed-wash-denim', x: 52, y: 66 },
      { num: 3, id: 'tatum-5-orbit', x: 46, y: 88 },
    ],
  },
];

export const CATALOG_DATA = {
  source: 'https://nike-makknzjs.myshopify.com/pages/runway',
  looks: [
    {
      name: 'The City Edit',
      gender: 'men',
      description: 'Grey runners, wide blue denim, base tee, and a charcoal knit.',
      image: `${ASSETS_BASE}original-look-1.webp`,
      thumbImage: `${ASSETS_BASE}model-1-640.webp`,
      products: ['tatum-5-orbit-copy', 'relaxed-wash-denim', 'tshirt', 'sweatshirt'],
    },
    {
      name: 'Gallery Opening',
      gender: 'men',
      description: 'Low sneakers, faded slate denim, and a crisp boxy tee.',
      image: `${ASSETS_BASE}original-look-5.webp`,
      thumbImage: `${ASSETS_BASE}model-5-640.webp`,
      products: ['tatum-5-orbit', 'charcoal-wide-trousers', 'tshirt'],
    },
    {
      name: 'Gallery Atelier',
      gender: 'men',
      description: 'Earth suede footwear, espresso trousers, and olive rib knitwear.',
      image: `${ASSETS_BASE}original-look-4.webp`,
      thumbImage: `${ASSETS_BASE}model-4-640.webp`,
      products: ['tatum-5-orbit', 'wide-espresso-trousers', 'tshirt', 'sweatshirt-plus'],
    },
    {
      name: 'Studio Day',
      gender: 'men',
      description: 'Crisp white sneakers, light-wash wide denim, and a black boxy tee.',
      image: `${ASSETS_BASE}original-look-6.webp`,
      thumbImage: `${ASSETS_BASE}model-6-640.webp`,
      products: ['tatum-5-orbit-copy', 'relaxed-wash-denim', 'tshirt'],
    },
    {
      name: 'Studio Study',
      gender: 'men',
      description: 'Matte footwear, charcoal wide trousers, base tee, and russet knit.',
      image: `${ASSETS_BASE}original-look-3.webp`,
      thumbImage: `${ASSETS_BASE}model-3-640.webp`,
      products: ['tatum-5-orbit', 'charcoal-wide-trousers', 'tshirt', 'sweatshirt'],
    },
    {
      name: 'Monochrome Edit',
      gender: 'men',
      description: 'Court sneakers, pale wash denim, layered tee, and grey fleece.',
      image: `${ASSETS_BASE}original-look-2.webp`,
      thumbImage: `${ASSETS_BASE}model-2-640.webp`,
      products: ['air-jordan-12-retro-copy', 'relaxed-wash-denim', 'tshirt', 'hoodie'],
    },
  ],
  womenLooks: [
    {
      name: 'Tailored Atelier',
      gender: 'women',
      description: 'Espresso loafers, cream pleated trousers, ivory tank, and charcoal wool blazer.',
      image: '/src/assets/images/women_look_1_1795791115020.jpg',
      thumbImage: '/src/assets/images/women_look_1_1795791115020.jpg',
      products: ['w-espresso-loafers', 'w-cream-trousers', 'w-ivory-ribbed-tank', 'w-charcoal-blazer'],
    },
    {
      name: 'SoHo Minimal',
      gender: 'women',
      description: 'Minimalist white court sneakers, vintage wide denim, and a boxy black tee.',
      image: '/src/assets/images/women_look_2_1795791114796.jpg',
      thumbImage: '/src/assets/images/women_look_2_1795791114796.jpg',
      products: ['w-court-sneakers', 'w-relaxed-denim', 'w-boxy-black-tee'],
    },
    {
      name: 'Gallery Drape',
      gender: 'women',
      description: 'Pointed ankle boots, chocolate satin maxi skirt, ivory mock-neck, and oatmeal drape.',
      image: '/src/assets/images/women_look_3_1795791115506.jpg',
      thumbImage: '/src/assets/images/women_look_3_1795791115506.jpg',
      products: ['w-ankle-boots', 'w-satin-maxi-skirt', 'w-ivory-ribbed-tank', 'w-oatmeal-cardigan'],
    },
    {
      name: 'Studio Trench',
      gender: 'women',
      description: 'Cream court sneakers, warm wide trousers, crisp inner layer, and olive trench coat.',
      image: '/src/assets/images/women_look_4_1795791115889.jpg',
      thumbImage: '/src/assets/images/women_look_4_1795791115889.jpg',
      products: ['w-court-sneakers', 'w-cream-trousers', 'w-ivory-ribbed-tank', 'w-olive-trench'],
    },
    {
      name: 'Cashmere Study',
      gender: 'women',
      description: 'Espresso leather flats, charcoal wool trousers, white base tee, and bordeaux merino.',
      image: '/src/assets/images/women_look_5_1795791116415.jpg',
      thumbImage: '/src/assets/images/women_look_5_1795791116415.jpg',
      products: ['w-espresso-loafers', 'w-charcoal-trousers', 'w-ivory-ribbed-tank', 'w-burgundy-merino-knit'],
    },
    {
      name: 'Monochrome Silk',
      gender: 'women',
      description: 'Black leather low-profile footwear, pale wide denim, ribbed tank, and oatmeal knit.',
      image: '/src/assets/images/women_look_6_1795791116695.jpg',
      thumbImage: '/src/assets/images/women_look_6_1795791116695.jpg',
      products: ['w-ankle-boots', 'w-relaxed-denim', 'w-ivory-ribbed-tank', 'w-oatmeal-cardigan'],
    },
  ],
  items: [
    // 01. Footwear (Men)
    {
      id: 'tatum-5-orbit-copy',
      name: 'Air Jordan 12 Retro',
      brand: 'Nikey | Password: 1',
      type: 'From the original lookbook',
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`,
      hoverImage: `${ASSETS_BASE}original-look-1.webp`,
      swatches: [
        { name: 'Steel Grey', hex: '#8F9196', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp` },
        { name: 'Stone Orbit', hex: '#B9B0A2', image: `${ASSETS_BASE}source-tatum-5-orbit.webp` },
      ],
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
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit.webp`,
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      swatches: [
        { name: 'Sand Orbit', hex: '#C4B69F', image: `${ASSETS_BASE}source-tatum-5-orbit.webp` },
        { name: 'Obsidian Court', hex: '#2B2928', image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp` },
      ],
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
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp`,
      hoverImage: `${ASSETS_BASE}original-look-2.webp`,
      swatches: [
        { name: 'Monochrome Slate', hex: '#393836', image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp` },
        { name: 'Chalk White', hex: '#EBE8E2', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp` },
      ],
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

    // 02. Trousers & Denim (Men)
    {
      id: 'relaxed-wash-denim',
      name: 'Relaxed Wash Denim',
      brand: 'Nike Archive',
      type: 'Wide-leg selvedge twill',
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-blue-wide-denim.jpg',
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      swatches: [
        { name: 'Vintage Indigo', hex: '#4B698B', image: './assets/product-blue-wide-denim.jpg' },
        { name: 'Charcoal Wash', hex: '#3D3E42', image: './assets/product-charcoal-denim.jpg' },
      ],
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
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-espresso-trousers.jpg',
      hoverImage: `${ASSETS_BASE}original-look-4.webp`,
      swatches: [
        { name: 'Espresso Twill', hex: '#4D392E', image: './assets/product-espresso-trousers.jpg' },
        { name: 'Slate Charcoal', hex: '#3E3F42', image: './assets/product-charcoal-denim.jpg' },
      ],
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
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: './assets/product-charcoal-denim.jpg',
      hoverImage: `${ASSETS_BASE}original-look-3.webp`,
      swatches: [
        { name: 'Slate Charcoal', hex: '#3B3C3E', image: './assets/product-charcoal-denim.jpg' },
        { name: 'Espresso Twill', hex: '#4D392E', image: './assets/product-espresso-trousers.jpg' },
      ],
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

    // 03. T-Shirts (Men)
    {
      id: 'tshirt',
      name: 'Tshirt',
      brand: 'Nike',
      type: 'From the original lookbook',
      gender: 'men',
      category: 'tee',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.tee,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-tshirt.webp`,
      hoverImage: `${ASSETS_BASE}original-look-5.webp`,
      swatches: [
        { name: 'Optic White', hex: '#F3F2EE', image: `${ASSETS_BASE}source-tshirt.webp` },
        { name: 'Obsidian', hex: '#1B1A19', image: `${ASSETS_BASE}source-hoodie-black.webp` },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56835911582001, a: true, o: ['S'] },
        { id: 56835911647537, a: true, o: ['M'] },
        { id: 56835911614769, a: true, o: ['L'] },
        { id: 56835911680305, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/tshirt',
    },

    // 04. Sweatshirts & Hoodies (Men)
    {
      id: 'sweatshirt',
      name: 'Sweatshirt',
      brand: 'Nike',
      type: 'From the original lookbook',
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt.webp`,
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      swatches: [
        { name: 'Charcoal Rib', hex: '#383736', image: `${ASSETS_BASE}source-sweatshirt.webp` },
        { name: 'Olive Rib', hex: '#63614E', image: `${ASSETS_BASE}source-sweatshirt-plus.webp` },
      ],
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
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt-plus.webp`,
      hoverImage: `${ASSETS_BASE}original-look-4.webp`,
      swatches: [
        { name: 'Olive Rib', hex: '#63614E', image: `${ASSETS_BASE}source-sweatshirt-plus.webp` },
        { name: 'Heather Ash', hex: '#B9B5AE', image: `${ASSETS_BASE}source-hoodie.webp` },
      ],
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
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie-black.webp`,
      hoverImage: './assets/editorial-studio-campaign.jpg',
      swatches: [
        { name: 'Noir Fleece', hex: '#191817', image: `${ASSETS_BASE}source-hoodie-black.webp` },
        { name: 'Heather Grey', hex: '#B2AFA9', image: `${ASSETS_BASE}source-hoodie.webp` },
      ],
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
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie.webp`,
      hoverImage: `${ASSETS_BASE}original-look-2.webp`,
      swatches: [
        { name: 'Heather Grey', hex: '#B2AFA9', image: `${ASSETS_BASE}source-hoodie.webp` },
        { name: 'Noir Fleece', hex: '#191817', image: `${ASSETS_BASE}source-hoodie-black.webp` },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836002185521, a: true, o: ['S'] },
        { id: 56836002251057, a: true, o: ['M'] },
        { id: 56836002218289, a: true, o: ['L'] },
        { id: 56836002283825, a: true, o: ['XL'] },
      ],
      url: 'https://nike-makknzjs.myshopify.com/products/hoodie',
    },

    // 05. Headwear (Men / Unisex)
    {
      id: 'utility-twill-cap',
      name: 'Utility Twill Cap',
      brand: 'Nike Headwear',
      type: 'Washed 6-panel cotton',
      gender: 'men',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 55,
      image: './assets/product-utility-cap.jpg',
      hoverImage: './assets/product-knit-marvin.jpg',
      swatches: [
        { name: 'Washed Olive', hex: '#5D5D4F', image: './assets/product-utility-cap.jpg' },
        { name: 'Oatmeal Merino', hex: '#C8BFB2', image: './assets/product-knit-marvin.jpg' },
      ],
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
      gender: 'men',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 65,
      image: './assets/product-knit-marvin.jpg',
      hoverImage: './assets/product-utility-cap.jpg',
      swatches: [
        { name: 'Stone Merino', hex: '#C5BDB0', image: './assets/product-knit-marvin.jpg' },
        { name: 'Washed Olive', hex: '#5D5D4F', image: './assets/product-utility-cap.jpg' },
      ],
      sizes: ['One Size'],
      variants: [{ id: 57100100500001, a: true, o: ['One Size'] }],
      url: '#collection',
    },
  ],
  womenItems: [
    // 01. Women's Footwear
    {
      id: 'w-espresso-loafers',
      name: 'Espresso Leather Loafers',
      brand: 'Atelier Footwear',
      type: 'Burnished calfskin penny loafer',
      gender: 'women',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'women-footwear',
      optionLabel: 'Shoe size',
      price: 185,
      image: '/src/assets/images/women_prod_loafers_1795791116553.jpg',
      hoverImage: '/src/assets/images/women_look_1_1795791115020.jpg',
      swatches: [
        { name: 'Espresso Calf', hex: '#3D271E', image: '/src/assets/images/women_prod_loafers_1795791116553.jpg' },
        { name: 'Onyx Leather', hex: '#181615', image: '/src/assets/images/women_prod_boots_1795791117970.jpg' },
      ],
      sizes: ['36', '37', '38', '39', '40', '41'],
      variants: [
        { id: 58100100100001, a: true, o: ['36'] },
        { id: 58100100100002, a: true, o: ['37'] },
        { id: 58100100100003, a: true, o: ['38'] },
        { id: 58100100100004, a: true, o: ['39'] },
        { id: 58100100100005, a: true, o: ['40'] },
        { id: 58100100100006, a: true, o: ['41'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-ankle-boots',
      name: 'Pointed Ankle Boots',
      brand: 'Atelier Footwear',
      type: 'Architectural kitten-heel calf boot',
      gender: 'women',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'women-footwear',
      optionLabel: 'Shoe size',
      price: 220,
      image: '/src/assets/images/women_prod_boots_1795791117970.jpg',
      hoverImage: '/src/assets/images/women_look_3_1795791115506.jpg',
      swatches: [
        { name: 'Noir Nappa', hex: '#181615', image: '/src/assets/images/women_prod_boots_1795791117970.jpg' },
        { name: 'Espresso Calf', hex: '#3D271E', image: '/src/assets/images/women_prod_loafers_1795791116553.jpg' },
      ],
      sizes: ['36', '37', '38', '39', '40', '41'],
      variants: [
        { id: 58100100200001, a: true, o: ['36'] },
        { id: 58100100200002, a: true, o: ['37'] },
        { id: 58100100200003, a: true, o: ['38'] },
        { id: 58100100200004, a: true, o: ['39'] },
        { id: 58100100200005, a: true, o: ['40'] },
        { id: 58100100200006, a: true, o: ['41'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-court-sneakers',
      name: 'Minimal Court Sneakers',
      brand: 'Atelier Footwear',
      type: 'Tumbled calfskin & suede low-top',
      gender: 'women',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'women-footwear',
      optionLabel: 'Shoe size',
      price: 155,
      image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`,
      hoverImage: '/src/assets/images/women_look_2_1795791114796.jpg',
      swatches: [
        { name: 'Chalk White', hex: '#ECE9E2', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp` },
        { name: 'Cream Suede', hex: '#D8CFC2', image: `${ASSETS_BASE}source-tatum-5-orbit.webp` },
      ],
      sizes: ['36', '37', '38', '39', '40', '41'],
      variants: [
        { id: 58100100300001, a: true, o: ['36'] },
        { id: 58100100300002, a: true, o: ['37'] },
        { id: 58100100300003, a: true, o: ['38'] },
        { id: 58100100300004, a: true, o: ['39'] },
        { id: 58100100300005, a: true, o: ['40'] },
        { id: 58100100300006, a: true, o: ['41'] },
      ],
      url: '#collection',
    },

    // 02. Women's Trousers, Denim & Skirts
    {
      id: 'w-cream-trousers',
      name: 'Cream Wide Wool Trousers',
      brand: 'Atelier Tailoring',
      type: 'Double-pleated brushed virgin wool',
      gender: 'women',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'women-bottoms',
      optionLabel: 'Waist',
      price: 175,
      image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg',
      hoverImage: '/src/assets/images/women_look_1_1795791115020.jpg',
      swatches: [
        { name: 'Ivory Cream', hex: '#EFECE6', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg' },
        { name: 'Slate Charcoal', hex: '#434548', image: './assets/product-charcoal-denim.jpg' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200100001, a: true, o: ['24'] },
        { id: 58100200100002, a: true, o: ['26'] },
        { id: 58100200100003, a: true, o: ['28'] },
        { id: 58100200100004, a: true, o: ['30'] },
        { id: 58100200100005, a: true, o: ['32'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-satin-maxi-skirt',
      name: 'Chocolate Bias Satin Skirt',
      brand: 'Atelier Silk',
      type: 'Heavyweight matte silk-viscose drape',
      gender: 'women',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'women-bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: '/src/assets/images/women_prod_satin_skirt_1795791117937.jpg',
      hoverImage: '/src/assets/images/women_look_3_1795791115506.jpg',
      swatches: [
        { name: 'Chocolate Silk', hex: '#4D3328', image: '/src/assets/images/women_prod_satin_skirt_1795791117937.jpg' },
        { name: 'Ivory Cream', hex: '#EFECE6', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200200001, a: true, o: ['24'] },
        { id: 58100200200002, a: true, o: ['26'] },
        { id: 58100200200003, a: true, o: ['28'] },
        { id: 58100200200004, a: true, o: ['30'] },
        { id: 58100200200005, a: true, o: ['32'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-relaxed-denim',
      name: 'High-Rise Relaxed Denim',
      brand: 'Atelier Denim',
      type: 'Organic stone-washed wide-leg cotton',
      gender: 'women',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'women-bottoms',
      optionLabel: 'Waist',
      price: 158,
      image: './assets/product-blue-wide-denim.jpg',
      hoverImage: '/src/assets/images/women_look_2_1795791114796.jpg',
      swatches: [
        { name: 'Vintage Wash', hex: '#6383A6', image: './assets/product-blue-wide-denim.jpg' },
        { name: 'Charcoal Slate', hex: '#3C3D40', image: './assets/product-charcoal-denim.jpg' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200300001, a: true, o: ['24'] },
        { id: 58100200300002, a: true, o: ['26'] },
        { id: 58100200300003, a: true, o: ['28'] },
        { id: 58100200300004, a: true, o: ['30'] },
        { id: 58100200300005, a: true, o: ['32'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-charcoal-trousers',
      name: 'Charcoal Tailored Trousers',
      brand: 'Atelier Tailoring',
      type: 'Fluid worsted wool-blend drape',
      gender: 'women',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'women-bottoms',
      optionLabel: 'Waist',
      price: 170,
      image: './assets/product-charcoal-denim.jpg',
      hoverImage: '/src/assets/images/women_look_5_1795791116415.jpg',
      swatches: [
        { name: 'Charcoal Wool', hex: '#3E4044', image: './assets/product-charcoal-denim.jpg' },
        { name: 'Ivory Cream', hex: '#EFECE6', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200400001, a: true, o: ['24'] },
        { id: 58100200400002, a: true, o: ['26'] },
        { id: 58100200400003, a: true, o: ['28'] },
        { id: 58100200400004, a: true, o: ['30'] },
        { id: 58100200400005, a: true, o: ['32'] },
      ],
      url: '#collection',
    },

    // 03. Women's Base Layers
    {
      id: 'w-ivory-ribbed-tank',
      name: 'Ivory Ribbed Cotton Tank',
      brand: 'Atelier Essentials',
      type: '2x2 organic combed cotton rib',
      gender: 'women',
      category: 'tee',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.tee,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 78,
      image: '/src/assets/images/women_prod_ribbed_tank_1795791126604.jpg',
      hoverImage: '/src/assets/images/women_look_6_1795791116695.jpg',
      swatches: [
        { name: 'Ivory Rib', hex: '#F2EDE3', image: '/src/assets/images/women_prod_ribbed_tank_1795791126604.jpg' },
        { name: 'Optic White', hex: '#FFFFFF', image: `${ASSETS_BASE}source-tshirt.webp` },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100300100001, a: true, o: ['XXS'] },
        { id: 58100300100002, a: true, o: ['XS'] },
        { id: 58100300100003, a: true, o: ['S'] },
        { id: 58100300100004, a: true, o: ['M'] },
        { id: 58100300100005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-boxy-black-tee',
      name: 'Boxy Heavyweight Studio Tee',
      brand: 'Atelier Essentials',
      type: 'Dropped-shoulder 280gsm jersey',
      gender: 'women',
      category: 'tee',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.tee,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 85,
      image: `${ASSETS_BASE}source-tshirt.webp`,
      hoverImage: '/src/assets/images/women_look_2_1795791114796.jpg',
      swatches: [
        { name: 'Pitch Noir', hex: '#181615', image: `${ASSETS_BASE}source-hoodie-black.webp` },
        { name: 'Ivory Rib', hex: '#F2EDE3', image: '/src/assets/images/women_prod_ribbed_tank_1795791126604.jpg' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100300200001, a: true, o: ['XXS'] },
        { id: 58100300200002, a: true, o: ['XS'] },
        { id: 58100300200003, a: true, o: ['S'] },
        { id: 58100300200004, a: true, o: ['M'] },
        { id: 58100300200005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },

    // 04. Women's Knitwear & Outerwear
    {
      id: 'w-burgundy-merino-knit',
      name: 'Burgundy Merino Crewneck',
      brand: 'Atelier Knitwear',
      type: 'Fine-gauge Italian merino wool',
      gender: 'women',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 195,
      image: '/src/assets/images/women_prod_merino_knit_1795791118987.jpg',
      hoverImage: '/src/assets/images/women_look_5_1795791116415.jpg',
      swatches: [
        { name: 'Bordeaux', hex: '#5D1E27', image: '/src/assets/images/women_prod_merino_knit_1795791118987.jpg' },
        { name: 'Heather Oatmeal', hex: '#C8BEB0', image: '/src/assets/images/women_prod_cardigan_1795791186237.jpg' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400100001, a: true, o: ['XXS'] },
        { id: 58100400100002, a: true, o: ['XS'] },
        { id: 58100400100003, a: true, o: ['S'] },
        { id: 58100400100004, a: true, o: ['M'] },
        { id: 58100400100005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-oatmeal-cardigan',
      name: 'Oatmeal Cashmere Cardigan',
      brand: 'Atelier Knitwear',
      type: 'Ribbed cashmere-merino horn button knit',
      gender: 'women',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 215,
      image: '/src/assets/images/women_prod_cardigan_1795791186237.jpg',
      hoverImage: '/src/assets/images/women_look_6_1795791116695.jpg',
      swatches: [
        { name: 'Heather Oatmeal', hex: '#C8BEB0', image: '/src/assets/images/women_prod_cardigan_1795791186237.jpg' },
        { name: 'Bordeaux', hex: '#5D1E27', image: '/src/assets/images/women_prod_merino_knit_1795791118987.jpg' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400200001, a: true, o: ['XXS'] },
        { id: 58100400200002, a: true, o: ['XS'] },
        { id: 58100400200003, a: true, o: ['S'] },
        { id: 58100400200004, a: true, o: ['M'] },
        { id: 58100400200005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-charcoal-blazer',
      name: 'Oversized Charcoal Blazer',
      brand: 'Atelier Outerwear',
      type: 'Single-breasted melange virgin wool',
      gender: 'women',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 295,
      image: '/src/assets/images/women_prod_blazer_1795791235307.jpg',
      hoverImage: '/src/assets/images/women_look_1_1795791115020.jpg',
      swatches: [
        { name: 'Charcoal Melange', hex: '#3B3B3D', image: '/src/assets/images/women_prod_blazer_1795791235307.jpg' },
        { name: 'Olive Taupe', hex: '#6B6554', image: '/src/assets/images/women_prod_trench_1795791235987.jpg' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400300001, a: true, o: ['XXS'] },
        { id: 58100400300002, a: true, o: ['XS'] },
        { id: 58100400300003, a: true, o: ['S'] },
        { id: 58100400300004, a: true, o: ['M'] },
        { id: 58100400300005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },
    {
      id: 'w-olive-trench',
      name: 'Olive-Taupe Gabardine Trench',
      brand: 'Atelier Outerwear',
      type: 'Belted water-repellent cotton twill',
      gender: 'women',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'women-apparel',
      optionLabel: 'Size',
      price: 340,
      image: '/src/assets/images/women_prod_trench_1795791235987.jpg',
      hoverImage: '/src/assets/images/women_look_4_1795791115889.jpg',
      swatches: [
        { name: 'Olive Taupe', hex: '#6B6554', image: '/src/assets/images/women_prod_trench_1795791235987.jpg' },
        { name: 'Charcoal Melange', hex: '#3B3B3D', image: '/src/assets/images/women_prod_blazer_1795791235307.jpg' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400400001, a: true, o: ['XXS'] },
        { id: 58100400400002, a: true, o: ['XS'] },
        { id: 58100400400003, a: true, o: ['S'] },
        { id: 58100400400004, a: true, o: ['M'] },
        { id: 58100400400005, a: true, o: ['L'] },
      ],
      url: '#collection',
    },

    // 05. Women's Bags & Accessories
    {
      id: 'w-taupe-tote',
      name: 'Pebbled Leather Shoulder Tote',
      brand: 'Atelier Leather',
      type: 'Structured full-grain pebbled calfskin',
      gender: 'women',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'women-apparel',
      optionLabel: 'Edition',
      price: 245,
      image: '/src/assets/images/women_prod_tote_bag_1795791237013.jpg',
      hoverImage: '/src/assets/images/lookbook_women_campaign_1795791237395.jpg',
      swatches: [
        { name: 'Warm Taupe', hex: '#8C7D6B', image: '/src/assets/images/women_prod_tote_bag_1795791237013.jpg' },
        { name: 'Stone Merino', hex: '#C5BDB0', image: './assets/product-knit-marvin.jpg' },
      ],
      sizes: ['One Size'],
      variants: [{ id: 58100500100001, a: true, o: ['One Size'] }],
      url: '#collection',
    },
  ],
};

export const ALL_COLLECTION_ITEMS = [...CATALOG_DATA.womenItems, ...CATALOG_DATA.items];

export function getLooksByGender(gender = 'women') {
  return gender === 'men' ? CATALOG_DATA.looks : CATALOG_DATA.womenLooks;
}

export function getPinSpecsByGender(gender = 'women') {
  return gender === 'men' ? LOOK_PIN_SPECS : WOMEN_LOOK_PIN_SPECS;
}

export function filterProductsByCategory(items, filterGroup) {
  if (!filterGroup || filterGroup === 'all') {
    return items.slice();
  }
  return items.filter((item) => item.filterGroup === filterGroup);
}

export function queryCollectionItems(
  items,
  { filterGroup = 'all', gender = 'all', wishlistIds = null, savedOnly = false, searchQuery = '', sortBy = 'featured' } = {}
) {
  let result = filterProductsByCategory(items, filterGroup);

  if (gender && gender !== 'all') {
    result = result.filter((item) => item.gender === gender || item.gender === 'unisex');
  }

  if (savedOnly) {
    const savedSet = wishlistIds instanceof Set ? wishlistIds : new Set(Array.isArray(wishlistIds) ? wishlistIds : []);
    result = result.filter((item) => savedSet.has(item.id));
  }

  const q = typeof searchQuery === 'string' ? searchQuery.trim().toLowerCase() : '';
  if (q) {
    result = result.filter((item) => {
      const hay = `${item.name} ${item.type || ''} ${item.brand || ''} ${item.category || ''} ${item.gender || ''}`.toLowerCase();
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

export function computeFreeShippingProgress(subtotal, threshold = FREE_SHIPPING_THRESHOLD) {
  const safeSub = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  const safeThreshold = Number.isFinite(threshold) && threshold > 0 ? threshold : FREE_SHIPPING_THRESHOLD;
  const remaining = Math.max(0, Math.round((safeThreshold - safeSub) * 100) / 100);
  const pct = Math.min(100, Math.round((safeSub / safeThreshold) * 100));
  return {
    threshold: safeThreshold,
    subtotal: safeSub,
    remaining,
    pct,
    unlocked: remaining === 0,
  };
}

export function computeLookBundlePricing(itemIds, items = ALL_COLLECTION_ITEMS) {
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

export function validateLookOrdering(looks = CATALOG_DATA.looks, items = ALL_COLLECTION_ITEMS) {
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
