export const ALLOWED_HOST = 'maison-atelier.myshopify.com';
export const ASSETS_BASE = 'https://reel-ref-try-the-look.vercel.app/assets/';
export const FREE_SHIPPING_THRESHOLD = 250;
export const FULL_LOOK_DISCOUNT_RATE = 0.1;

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
    { num: 1, id: 'steel-court-low', x: 43, y: 93 },
    { num: 2, id: 'relaxed-wash-denim', x: 47, y: 67 },
    { num: 3, id: 'tshirt', x: 47, y: 45 },
    { num: 4, id: 'sweatshirt', x: 44, y: 27 },
  ],
  // Look 2: Gallery Opening (model-5) — Shoes -> Faded Denim -> White Boxy Tee
  [
    { num: 1, id: 'sand-nubuck-runner', x: 64, y: 94 },
    { num: 2, id: 'charcoal-wide-trousers', x: 46, y: 67 },
    { num: 3, id: 'tshirt', x: 49, y: 29 },
  ],
  // Look 3: Gallery Atelier (model-4) — Shoes -> Espresso Trousers -> Inner Tee -> Olive Rib Knit
  [
    { num: 1, id: 'sand-nubuck-runner', x: 42, y: 93 },
    { num: 2, id: 'wide-espresso-trousers', x: 46, y: 67 },
    { num: 3, id: 'tshirt', x: 36, y: 47 },
    { num: 4, id: 'sweatshirt-plus', x: 46, y: 30 },
  ],
  // Look 4: Studio Day (model-6) — Shoes -> Light Wash Denim -> Black Boxy Tee
  [
    { num: 1, id: 'steel-court-low', x: 40, y: 92 },
    { num: 2, id: 'relaxed-wash-denim', x: 53, y: 67 },
    { num: 3, id: 'tshirt', x: 51, y: 28 },
  ],
  // Look 5: Studio Study (model-3) — Shoes -> Charcoal Trousers -> Inner Tee -> Russet Crewneck
  [
    { num: 1, id: 'sand-nubuck-runner', x: 44, y: 94 },
    { num: 2, id: 'charcoal-wide-trousers', x: 47, y: 68 },
    { num: 3, id: 'tshirt', x: 51, y: 47 },
    { num: 4, id: 'sweatshirt', x: 50, y: 28 },
  ],
  // Look 6: Monochrome Edit (model-2) — Shoes -> Pale Wash Denim -> Inner Tee -> Heather Sweatshirt
  [
    { num: 1, id: 'monochrome-court-low', x: 39, y: 93 },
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
      { num: 3, id: 'sand-nubuck-runner', x: 46, y: 88 },
    ],
  },
];

export const CATALOG_DATA = {
  source: '/collections/all',
  looks: [
    {
      slug: 'the-city-edit',
      name: 'The City Edit',
      gender: 'men',
      description: 'Steel-grey quilted leather sneakers, wide indigo selvedge denim, combed jersey tee, and charcoal rib knit.',
      image: `${ASSETS_BASE}original-look-1.webp`,
      thumbImage: `${ASSETS_BASE}model-1-640.webp`,
      products: ['steel-court-low', 'relaxed-wash-denim', 'tshirt', 'sweatshirt'],
    },
    {
      slug: 'gallery-opening',
      name: 'Gallery Opening',
      gender: 'men',
      description: 'Sand nubuck runners, enzyme-washed charcoal trousers, and a structured boxy studio tee.',
      image: `${ASSETS_BASE}original-look-5.webp`,
      thumbImage: `${ASSETS_BASE}model-5-640.webp`,
      products: ['sand-nubuck-runner', 'charcoal-wide-trousers', 'tshirt'],
    },
    {
      slug: 'gallery-atelier',
      name: 'Gallery Atelier',
      gender: 'men',
      description: 'Sand nubuck footwear, espresso pleated trousers, combed jersey base, and olive merino knitwear.',
      image: `${ASSETS_BASE}original-look-4.webp`,
      thumbImage: `${ASSETS_BASE}model-4-640.webp`,
      products: ['sand-nubuck-runner', 'wide-espresso-trousers', 'tshirt', 'sweatshirt-plus'],
    },
    {
      slug: 'studio-day',
      name: 'Studio Day',
      gender: 'men',
      description: 'Low-profile steel court footwear, relaxed-wash wide denim, and a 320gsm studio tee.',
      image: `${ASSETS_BASE}original-look-6.webp`,
      thumbImage: `${ASSETS_BASE}model-6-640.webp`,
      products: ['steel-court-low', 'relaxed-wash-denim', 'tshirt'],
    },
    {
      slug: 'studio-study',
      name: 'Studio Study',
      gender: 'men',
      description: 'Matte nubuck runners, charcoal wide trousers, base tee, and ribbed crewneck knit.',
      image: `${ASSETS_BASE}original-look-3.webp`,
      thumbImage: `${ASSETS_BASE}model-3-640.webp`,
      products: ['sand-nubuck-runner', 'charcoal-wide-trousers', 'tshirt', 'sweatshirt'],
    },
    {
      slug: 'monochrome-edit',
      name: 'Monochrome Edit',
      gender: 'men',
      description: 'Monochrome leather court sneakers, pale-wash selvedge denim, layered tee, and heather loopback fleece.',
      image: `${ASSETS_BASE}original-look-2.webp`,
      thumbImage: `${ASSETS_BASE}model-2-640.webp`,
      products: ['monochrome-court-low', 'relaxed-wash-denim', 'tshirt', 'hoodie'],
    },
  ],
  womenLooks: [
    {
      slug: 'tailored-atelier',
      name: 'Tailored Atelier',
      gender: 'women',
      description: 'Espresso loafers, cream pleated trousers, ivory tank, and charcoal wool blazer.',
      image: '/assets/women-look-1.webp',
      thumbImage: '/assets/women-look-1.webp',
      products: ['w-espresso-loafers', 'w-cream-trousers', 'w-ivory-ribbed-tank', 'w-charcoal-blazer'],
    },
    {
      slug: 'soho-minimal',
      name: 'SoHo Minimal',
      gender: 'women',
      description: 'Minimalist white court sneakers, vintage wide denim, and a boxy heavyweight studio tee.',
      image: '/assets/women-look-2.webp',
      thumbImage: '/assets/women-look-2.webp',
      products: ['w-court-sneakers', 'w-relaxed-denim', 'w-boxy-black-tee'],
    },
    {
      slug: 'gallery-drape',
      name: 'Gallery Drape',
      gender: 'women',
      description: 'Pointed ankle boots, chocolate satin maxi skirt, ivory ribbed tank, and oatmeal cashmere drape.',
      image: '/assets/women-look-3.webp',
      thumbImage: '/assets/women-look-3.webp',
      products: ['w-ankle-boots', 'w-satin-maxi-skirt', 'w-ivory-ribbed-tank', 'w-oatmeal-cardigan'],
    },
    {
      slug: 'studio-trench',
      name: 'Studio Trench',
      gender: 'women',
      description: 'Cream court sneakers, warm wide wool trousers, crisp inner layer, and olive-taupe trench coat.',
      image: '/assets/women-look-4.webp',
      thumbImage: '/assets/women-look-4.webp',
      products: ['w-court-sneakers', 'w-cream-trousers', 'w-ivory-ribbed-tank', 'w-olive-trench'],
    },
    {
      slug: 'cashmere-study',
      name: 'Cashmere Study',
      gender: 'women',
      description: 'Espresso leather loafers, charcoal wool trousers, ribbed base layer, and bordeaux merino knit.',
      image: '/assets/women-look-5.webp',
      thumbImage: '/assets/women-look-5.webp',
      products: ['w-espresso-loafers', 'w-charcoal-trousers', 'w-ivory-ribbed-tank', 'w-burgundy-merino-knit'],
    },
    {
      slug: 'monochrome-silk',
      name: 'Monochrome Silk',
      gender: 'women',
      description: 'Black leather low-profile ankle boots, wide-leg denim, ribbed tank, and oatmeal cashmere cardigan.',
      image: '/assets/women-look-6.webp',
      thumbImage: '/assets/women-look-6.webp',
      products: ['w-ankle-boots', 'w-relaxed-denim', 'w-ivory-ribbed-tank', 'w-oatmeal-cardigan'],
    },
  ],
  items: [
    // 01. Footwear (Men)
    {
      id: 'steel-court-low',
      sku: 'ATL-MFW-012',
      name: 'Steel Quilted Court Low',
      brand: 'Atelier Footwear',
      type: 'Quilted full-grain leather court sneaker',
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`,
      hoverImage: `${ASSETS_BASE}original-look-1.webp`,
      fabric: 'Full-grain tumbled leather upper, sculpted rubber cupsole, textile lining.',
      fitNote: 'True to EU size. Roomy forefoot accommodates wider-hem selvedge trousers cleanly.',
      care: 'Wipe with damp cloth after wear; condition calfskin quarterly.',
      swatches: [
        { name: 'Steel Grey', hex: '#8F9196', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`, mediaFilter: '' },
        { name: 'Slate Graphite', hex: '#4B4D52', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`, mediaFilter: 'brightness(0.68) contrast(1.16)', isColorPreview: true },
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
      url: '/products/steel-court-low',
    },
    {
      id: 'sand-nubuck-runner',
      sku: 'ATL-MFW-005',
      name: 'Sand Nubuck Runner',
      brand: 'Atelier Footwear',
      type: 'Sand nubuck & matte calfskin runner',
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-tatum-5-orbit.webp`,
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      fabric: 'Brushed nubuck quarters, suede toe overlay, tonal stitched midsole.',
      fitNote: 'Standard EU court fit with padded ankle collar.',
      care: 'Brush lightly with a soft suede crepe brush; avoid direct water saturation.',
      swatches: [
        { name: 'Sand Stone', hex: '#C4B69F', image: `${ASSETS_BASE}source-tatum-5-orbit.webp`, mediaFilter: '' },
        { name: 'Warm Clay', hex: '#8E735D', image: `${ASSETS_BASE}source-tatum-5-orbit.webp`, mediaFilter: 'sepia(0.32) saturate(1.18) brightness(0.76)', isColorPreview: true },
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
      url: '/products/sand-nubuck-runner',
    },
    {
      id: 'monochrome-court-low',
      sku: 'ATL-MFW-019',
      name: 'Slate Monochrome Court',
      brand: 'Atelier Footwear',
      type: 'Monochrome matte leather court sneaker',
      gender: 'men',
      category: 'footwear',
      filterGroup: 'footwear',
      orderRank: ORDER_RANKS.footwear,
      sizeGuide: 'footwear',
      optionLabel: 'Shoe size',
      price: 149,
      image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp`,
      hoverImage: `${ASSETS_BASE}original-look-2.webp`,
      fabric: 'Matte calf leather paneling with tonal waxed cotton laces.',
      fitNote: 'True to size; engineered to anchor full-length wide denim.',
      care: 'Clean gently with dry leather cloth and store with cedar shoe trees.',
      swatches: [
        { name: 'Monochrome Slate', hex: '#393836', image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp`, mediaFilter: '' },
        { name: 'Chalk Ash', hex: '#D6D2CA', image: `${ASSETS_BASE}source-air-jordan-12-retro-copy.webp`, mediaFilter: 'brightness(1.48) saturate(0.4)', isColorPreview: true },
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
      url: '/products/monochrome-court-low',
    },

    // 02. Trousers & Denim (Men)
    {
      id: 'relaxed-wash-denim',
      sku: 'ATL-MBT-021',
      name: 'Relaxed Wash Denim',
      brand: 'Atelier Denim',
      type: 'Wide-leg selvedge twill',
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: '/assets/product-blue-wide-denim.jpg',
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      fabric: '14oz organic Japanese cotton shuttle-loom selvedge denim.',
      fitNote: 'Mid-to-high rise with generous wide straight leg meant to pool slightly at the shoe.',
      care: 'Machine wash cold inside out; hang dry away from direct sun.',
      swatches: [
        { name: 'Vintage Indigo', hex: '#4B698B', image: '/assets/product-blue-wide-denim.jpg', mediaFilter: '' },
        { name: 'Charcoal Wash', hex: '#3D3E42', image: '/assets/product-charcoal-denim.jpg', mediaFilter: '' },
      ],
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100100001, a: true, o: ['28'] },
        { id: 57100100100002, a: true, o: ['30'] },
        { id: 57100100100003, a: true, o: ['32'] },
        { id: 57100100100004, a: true, o: ['34'] },
        { id: 57100100100005, a: true, o: ['36'] },
      ],
      url: '/products/relaxed-wash-denim',
    },
    {
      id: 'wide-espresso-trousers',
      sku: 'ATL-MBT-022',
      name: 'Wide Espresso Trousers',
      brand: 'Atelier Tailoring',
      type: 'Pleated brushed twill',
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: '/assets/product-espresso-trousers.jpg',
      hoverImage: `${ASSETS_BASE}original-look-4.webp`,
      fabric: 'Heavy 340gsm brushed cotton-gabardine twill with horn button closure.',
      fitNote: 'Relaxed architectural double pleat; full-length drape.',
      care: 'Dry clean recommended or cold gentle steam.',
      swatches: [
        { name: 'Espresso Twill', hex: '#4D392E', image: '/assets/product-espresso-trousers.jpg', mediaFilter: '' },
        { name: 'Dark Slate', hex: '#36373B', image: '/assets/product-espresso-trousers.jpg', mediaFilter: 'grayscale(0.88) brightness(0.82) contrast(1.1)', isColorPreview: true },
      ],
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100200001, a: true, o: ['28'] },
        { id: 57100100200002, a: true, o: ['30'] },
        { id: 57100100200003, a: true, o: ['32'] },
        { id: 57100100200004, a: true, o: ['34'] },
        { id: 57100100200005, a: true, o: ['36'] },
      ],
      url: '/products/wide-espresso-trousers',
    },
    {
      id: 'charcoal-wide-trousers',
      sku: 'ATL-MBT-023',
      name: 'Charcoal Wide Trousers',
      brand: 'Atelier Tailoring',
      type: 'Enzyme-washed slate cotton',
      gender: 'men',
      category: 'bottoms',
      filterGroup: 'bottoms',
      orderRank: ORDER_RANKS.bottoms,
      sizeGuide: 'bottoms',
      optionLabel: 'Waist',
      price: 165,
      image: '/assets/product-charcoal-denim.jpg',
      hoverImage: `${ASSETS_BASE}original-look-3.webp`,
      fabric: 'Enzyme-washed slate canvas-cotton with deep front pleats.',
      fitNote: 'Wide-leg tailored drape; take your true waist measurement.',
      care: 'Wash cold gentle cycle; tumble dry low or hang to dry.',
      swatches: [
        { name: 'Slate Charcoal', hex: '#3B3C3E', image: '/assets/product-charcoal-denim.jpg', mediaFilter: '' },
        { name: 'Espresso Twill', hex: '#4D392E', image: '/assets/product-espresso-trousers.jpg', mediaFilter: '' },
      ],
      sizes: ['28', '30', '32', '34', '36'],
      variants: [
        { id: 57100100300001, a: true, o: ['28'] },
        { id: 57100100300002, a: true, o: ['30'] },
        { id: 57100100300003, a: true, o: ['32'] },
        { id: 57100100300004, a: true, o: ['34'] },
        { id: 57100100300005, a: true, o: ['36'] },
      ],
      url: '/products/charcoal-wide-trousers',
    },

    // 03. T-Shirts (Men)
    {
      id: 'tshirt',
      sku: 'ATL-MTP-031',
      name: 'Heavyweight Boxy Studio Tee',
      brand: 'Atelier Essentials',
      type: '320gsm combed cotton jersey',
      gender: 'men',
      category: 'tee',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.tee,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-tshirt.webp`,
      hoverImage: `${ASSETS_BASE}original-look-5.webp`,
      fabric: '320gsm long-staple combed organic cotton dry-hand jersey.',
      fitNote: 'Boxy dropped-shoulder block with high-ribbed collar designed to layer under knitwear.',
      care: 'Wash cold with like colors; reshape flat while damp.',
      swatches: [
        { name: 'Optic White', hex: '#F3F2EE', image: `${ASSETS_BASE}source-tshirt.webp`, mediaFilter: '' },
        { name: 'Obsidian Noir', hex: '#1B1A19', image: `${ASSETS_BASE}source-tshirt.webp`, mediaFilter: 'invert(0.88) hue-rotate(180deg) contrast(1.08)', isColorPreview: true },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56835911582001, a: true, o: ['S'] },
        { id: 56835911647537, a: true, o: ['M'] },
        { id: 56835911614769, a: true, o: ['L'] },
        { id: 56835911680305, a: true, o: ['XL'] },
      ],
      url: '/products/tshirt',
    },

    // 04. Sweatshirts & Hoodies (Men)
    {
      id: 'sweatshirt',
      sku: 'ATL-MKN-041',
      name: 'Charcoal Rib Crewneck Knit',
      brand: 'Atelier Knitwear',
      type: 'Heavyweight brushed rib cotton-wool',
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt.webp`,
      hoverImage: '/src/assets/images/lookbook_men_campaign_1795791126536.jpg',
      fabric: '70% organic combed cotton, 30% extra-fine Italian merino fisherman rib.',
      fitNote: 'Relaxed cropped torso with structured saddle shoulders.',
      care: 'Hand wash cold or dry clean; dry flat on towel.',
      swatches: [
        { name: 'Charcoal Rib', hex: '#383736', image: `${ASSETS_BASE}source-sweatshirt.webp`, mediaFilter: '' },
        { name: 'Olive Rib', hex: '#63614E', image: `${ASSETS_BASE}source-sweatshirt-plus.webp`, mediaFilter: '' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56835806396721, a: true, o: ['S'] },
        { id: 56835806462257, a: true, o: ['M'] },
        { id: 56835806429489, a: true, o: ['L'] },
        { id: 56835806495025, a: true, o: ['XL'] },
      ],
      url: '/products/sweatshirt',
    },
    {
      id: 'sweatshirt-plus',
      sku: 'ATL-MKN-042',
      name: 'Olive Merino Crewneck',
      brand: 'Atelier Knitwear',
      type: 'Double-knit merino blend sweater',
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-sweatshirt-plus.webp`,
      hoverImage: `${ASSETS_BASE}original-look-4.webp`,
      fabric: '500gsm double-knit merino-cotton with linked rib collar and cuffs.',
      fitNote: 'Generous torso volume layered smoothly over wide-leg trousers.',
      care: 'Hand wash cold with wool detergent; dry flat.',
      swatches: [
        { name: 'Olive Rib', hex: '#63614E', image: `${ASSETS_BASE}source-sweatshirt-plus.webp`, mediaFilter: '' },
        { name: 'Charcoal Rib', hex: '#383736', image: `${ASSETS_BASE}source-sweatshirt.webp`, mediaFilter: '' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836143743281, a: true, o: ['S'] },
        { id: 56836143808817, a: true, o: ['M'] },
        { id: 56836143776049, a: true, o: ['L'] },
        { id: 56836143841585, a: true, o: ['XL'] },
      ],
      url: '/products/sweatshirt-plus',
    },
    {
      id: 'hoodie-black',
      sku: 'ATL-MKN-043',
      name: 'Noir Heavyweight Fleece Hoodie',
      brand: 'Atelier Knitwear',
      type: '440gsm brushed loopback organic fleece',
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie-black.webp`,
      hoverImage: '/assets/editorial-studio-campaign.jpg',
      fabric: '440gsm heavyweight organic cotton loopback French terry with double-lined hood.',
      fitNote: 'Boxy studio block with minimal rib tension at hem.',
      care: 'Cold machine wash; line dry.',
      swatches: [
        { name: 'Noir Fleece', hex: '#191817', image: `${ASSETS_BASE}source-hoodie-black.webp`, mediaFilter: '' },
        { name: 'Heather Grey', hex: '#B2AFA9', image: `${ASSETS_BASE}source-hoodie.webp`, mediaFilter: '' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836251681073, a: true, o: ['S'] },
        { id: 56836251746609, a: true, o: ['M'] },
        { id: 56836251713841, a: true, o: ['L'] },
        { id: 56836251779377, a: true, o: ['XL'] },
      ],
      url: '/products/hoodie-black',
    },
    {
      id: 'hoodie',
      sku: 'ATL-MKN-044',
      name: 'Heather Loopback Hoodie',
      brand: 'Atelier Knitwear',
      type: 'Washed heather French terry fleece',
      gender: 'men',
      category: 'knit',
      filterGroup: 'tops',
      orderRank: ORDER_RANKS.knit,
      sizeGuide: 'apparel',
      optionLabel: 'Size',
      price: 199,
      image: `${ASSETS_BASE}source-hoodie.webp`,
      hoverImage: `${ASSETS_BASE}original-look-2.webp`,
      fabric: '440gsm melange French terry milled with pre-shrunk matte finish.',
      fitNote: 'Relaxed studio silhouette; true to letter size.',
      care: 'Machine wash cold gentle cycle; avoid tumble dry.',
      swatches: [
        { name: 'Heather Grey', hex: '#B2AFA9', image: `${ASSETS_BASE}source-hoodie.webp`, mediaFilter: '' },
        { name: 'Noir Fleece', hex: '#191817', image: `${ASSETS_BASE}source-hoodie-black.webp`, mediaFilter: '' },
      ],
      sizes: ['S', 'M', 'L', 'XL'],
      variants: [
        { id: 56836002185521, a: true, o: ['S'] },
        { id: 56836002251057, a: true, o: ['M'] },
        { id: 56836002218289, a: true, o: ['L'] },
        { id: 56836002283825, a: true, o: ['XL'] },
      ],
      url: '/products/hoodie',
    },

    // 05. Headwear (Men / Unisex)
    {
      id: 'utility-twill-cap',
      sku: 'ATL-MAC-051',
      name: 'Utility Twill Cap',
      brand: 'Atelier Headwear',
      type: 'Washed 6-panel cotton',
      gender: 'men',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 55,
      image: '/assets/product-utility-cap.jpg',
      hoverImage: '/assets/product-utility-cap.jpg',
      fabric: 'Peached heavy cotton twill with tonal brass slide adjuster.',
      fitNote: 'Adjustable crown strap.',
      care: 'Spot clean with damp sponge.',
      swatches: [
        { name: 'Washed Olive', hex: '#5D5D4F', image: '/assets/product-utility-cap.jpg', mediaFilter: '' },
        { name: 'Oatmeal Stone', hex: '#C8BFB2', image: '/assets/product-utility-cap.jpg', mediaFilter: 'sepia(0.28) saturate(0.6) brightness(1.24)', isColorPreview: true },
      ],
      sizes: ['S/M', 'L/XL'],
      variants: [
        { id: 57100100400001, a: true, o: ['S/M'] },
        { id: 57100100400002, a: true, o: ['L/XL'] },
      ],
      url: '/products/utility-twill-cap',
    },
    {
      id: 'ribbed-knit-marvin',
      sku: 'ATL-MAC-052',
      name: 'Ribbed Knit Marvin',
      brand: 'Atelier Headwear',
      type: 'Heavy merino-cotton cuff beanie',
      gender: 'men',
      category: 'headwear',
      filterGroup: 'headwear',
      orderRank: ORDER_RANKS.headwear,
      sizeGuide: 'apparel',
      optionLabel: 'Fit',
      price: 65,
      image: '/assets/product-knit-marvin.jpg',
      hoverImage: '/assets/product-knit-marvin.jpg',
      fabric: '100% Australian merino and long-staple cotton shallow-turn rib knit.',
      fitNote: 'Adaptive unisex stretch.',
      care: 'Hand wash cold; dry flat.',
      swatches: [
        { name: 'Stone Merino', hex: '#C5BDB0', image: '/assets/product-knit-marvin.jpg', mediaFilter: '' },
        { name: 'Washed Olive', hex: '#5D5D4F', image: '/assets/product-knit-marvin.jpg', mediaFilter: 'sepia(0.35) hue-rotate(28deg) saturate(0.95) brightness(0.72)', isColorPreview: true },
      ],
      sizes: ['One Size'],
      variants: [{ id: 57100100500001, a: true, o: ['One Size'] }],
      url: '/products/ribbed-knit-marvin',
    },
  ],
  womenItems: [
    // 01. Women's Footwear
    {
      id: 'w-espresso-loafers',
      sku: 'ATL-WFW-011',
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
      fabric: 'Vegetable-tanned Italian calfskin upper with stacked leather heel and stitched storm welt.',
      fitNote: 'True to EU size with almond toe box.',
      care: 'Buff with neutral beeswax polish.',
      swatches: [
        { name: 'Espresso Calf', hex: '#3D271E', image: '/src/assets/images/women_prod_loafers_1795791116553.jpg', mediaFilter: '' },
        { name: 'Onyx Leather', hex: '#181615', image: '/src/assets/images/women_prod_loafers_1795791116553.jpg', mediaFilter: 'grayscale(0.9) brightness(0.68) contrast(1.18)', isColorPreview: true },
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
      url: '/products/w-espresso-loafers',
    },
    {
      id: 'w-ankle-boots',
      sku: 'ATL-WFW-012',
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
      fabric: 'Supple full-grain nappa leather with concealed inner zip and 45mm sculpted heel.',
      fitNote: 'Elongated toe; size up half if wearing thicker merino socks.',
      care: 'Treat with hydrating calf cream and keep trees inserted.',
      swatches: [
        { name: 'Noir Nappa', hex: '#181615', image: '/src/assets/images/women_prod_boots_1795791117970.jpg', mediaFilter: '' },
        { name: 'Espresso Calf', hex: '#4B2F22', image: '/src/assets/images/women_prod_boots_1795791117970.jpg', mediaFilter: 'sepia(0.55) hue-rotate(-14deg) saturate(1.25) brightness(0.92)', isColorPreview: true },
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
      url: '/products/w-ankle-boots',
    },
    {
      id: 'w-court-sneakers',
      sku: 'ATL-WFW-013',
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
      fabric: 'Minimalist white tumbled calfskin paired with natural cork footbed.',
      fitNote: 'True to EU size; padded collar for all-day gallery wear.',
      care: 'Spot clean suede trim lightly with a soft brush.',
      swatches: [
        { name: 'Chalk White', hex: '#ECE9E2', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`, mediaFilter: '' },
        { name: 'Cream Suede', hex: '#D8CFC2', image: `${ASSETS_BASE}source-tatum-5-orbit-copy.webp`, mediaFilter: 'sepia(0.24) saturate(1.15) brightness(0.97)', isColorPreview: true },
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
      url: '/products/w-court-sneakers',
    },

    // 02. Women's Trousers, Denim & Skirts
    {
      id: 'w-cream-trousers',
      sku: 'ATL-WBT-021',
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
      fabric: '100% Italian virgin wool flannel lined to the knee in cupro silk.',
      fitNote: 'High-waisted full-volume leg with deep pleats.',
      care: 'Dry clean only; press lightly under cloth.',
      swatches: [
        { name: 'Ivory Cream', hex: '#EFECE6', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg', mediaFilter: '' },
        { name: 'Slate Charcoal', hex: '#434548', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg', mediaFilter: 'grayscale(0.95) brightness(0.42) contrast(1.2)', isColorPreview: true },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200100001, a: true, o: ['24'] },
        { id: 58100200100002, a: true, o: ['26'] },
        { id: 58100200100003, a: true, o: ['28'] },
        { id: 58100200100004, a: true, o: ['30'] },
        { id: 58100200100005, a: true, o: ['32'] },
      ],
      url: '/products/w-cream-trousers',
    },
    {
      id: 'w-satin-maxi-skirt',
      sku: 'ATL-WBT-022',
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
      fabric: 'Bias-cut 22-momme silk crepe-back satin with concealed elasticized inner waist.',
      fitNote: 'Fluid ankle length that skims the hip cleanly.',
      care: 'Delicate dry clean only; steam from reverse.',
      swatches: [
        { name: 'Chocolate Silk', hex: '#4D3328', image: '/src/assets/images/women_prod_satin_skirt_1795791117937.jpg', mediaFilter: '' },
        { name: 'Pearl Ivory', hex: '#EAE5DC', image: '/src/assets/images/women_prod_satin_skirt_1795791117937.jpg', mediaFilter: 'grayscale(0.92) brightness(1.95) contrast(0.92)', isColorPreview: true },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200200001, a: true, o: ['24'] },
        { id: 58100200200002, a: true, o: ['26'] },
        { id: 58100200200003, a: true, o: ['28'] },
        { id: 58100200200004, a: true, o: ['30'] },
        { id: 58100200200005, a: true, o: ['32'] },
      ],
      url: '/products/w-satin-maxi-skirt',
    },
    {
      id: 'w-relaxed-denim',
      sku: 'ATL-WBT-023',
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
      image: '/assets/product-blue-wide-denim.jpg',
      hoverImage: '/src/assets/images/women_look_2_1795791114796.jpg',
      fabric: '13oz certified organic non-stretch cotton denim with brushed nickel hardware.',
      fitNote: 'High rise fitted at waist, relaxing into a clean puddle hem.',
      care: 'Cold wash inside out; air dry flat.',
      swatches: [
        { name: 'Vintage Wash', hex: '#6383A6', image: '/assets/product-blue-wide-denim.jpg', mediaFilter: '' },
        { name: 'Charcoal Slate', hex: '#3C3D40', image: '/assets/product-charcoal-denim.jpg', mediaFilter: '' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200300001, a: true, o: ['24'] },
        { id: 58100200300002, a: true, o: ['26'] },
        { id: 58100200300003, a: true, o: ['28'] },
        { id: 58100200300004, a: true, o: ['30'] },
        { id: 58100200300005, a: true, o: ['32'] },
      ],
      url: '/products/w-relaxed-denim',
    },
    {
      id: 'w-charcoal-trousers',
      sku: 'ATL-WBT-024',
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
      image: '/assets/product-charcoal-denim.jpg',
      hoverImage: '/src/assets/images/women_look_5_1795791116415.jpg',
      fabric: 'Fluid worsted wool-twill tailored with clean hook-and-bar waistband.',
      fitNote: 'Tailored waist with draped wide-straight leg.',
      care: 'Dry clean only.',
      swatches: [
        { name: 'Charcoal Wool', hex: '#3E4044', image: '/assets/product-charcoal-denim.jpg', mediaFilter: '' },
        { name: 'Ivory Cream', hex: '#EFECE6', image: '/src/assets/images/women_prod_cream_trousers_1795791117300.jpg', mediaFilter: '' },
      ],
      sizes: ['24', '26', '28', '30', '32'],
      variants: [
        { id: 58100200400001, a: true, o: ['24'] },
        { id: 58100200400002, a: true, o: ['26'] },
        { id: 58100200400003, a: true, o: ['28'] },
        { id: 58100200400004, a: true, o: ['30'] },
        { id: 58100200400005, a: true, o: ['32'] },
      ],
      url: '/products/w-charcoal-trousers',
    },

    // 03. Women's Base Layers
    {
      id: 'w-ivory-ribbed-tank',
      sku: 'ATL-WTP-031',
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
      fabric: '2x2 organic combed cotton rib knit with clean high scoop neckline.',
      fitNote: 'Close sculpted fit engineered to layer smoothly under blazers and knitwear.',
      care: 'Machine wash cold gentle bag; dry flat.',
      swatches: [
        { name: 'Ivory Rib', hex: '#F2EDE3', image: '/src/assets/images/women_prod_ribbed_tank_1795791126604.jpg', mediaFilter: '' },
        { name: 'Optic White', hex: '#FFFFFF', image: '/src/assets/images/women_prod_ribbed_tank_1795791126604.jpg', mediaFilter: 'saturate(0.45) brightness(1.06) contrast(1.04)', isColorPreview: true },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100300100001, a: true, o: ['XXS'] },
        { id: 58100300100002, a: true, o: ['XS'] },
        { id: 58100300100003, a: true, o: ['S'] },
        { id: 58100300100004, a: true, o: ['M'] },
        { id: 58100300100005, a: true, o: ['L'] },
      ],
      url: '/products/w-ivory-ribbed-tank',
    },
    {
      id: 'w-boxy-black-tee',
      sku: 'ATL-WTP-032',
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
      fabric: '280gsm organic carded jersey with matte compact collar rib.',
      fitNote: 'Relaxed cropped-boxy drape pairs cleanly with high-rise denim.',
      care: 'Cold wash gentle cycle; dry flat.',
      swatches: [
        { name: 'Pitch Noir', hex: '#181615', image: `${ASSETS_BASE}source-tshirt.webp`, mediaFilter: 'invert(0.88) hue-rotate(180deg) contrast(1.08)', isColorPreview: true },
        { name: 'Chalk White', hex: '#F3F2EE', image: `${ASSETS_BASE}source-tshirt.webp`, mediaFilter: '' },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100300200001, a: true, o: ['XXS'] },
        { id: 58100300200002, a: true, o: ['XS'] },
        { id: 58100300200003, a: true, o: ['S'] },
        { id: 58100300200004, a: true, o: ['M'] },
        { id: 58100300200005, a: true, o: ['L'] },
      ],
      url: '/products/w-boxy-black-tee',
    },

    // 04. Women's Knitwear & Outerwear
    {
      id: 'w-burgundy-merino-knit',
      sku: 'ATL-WKN-041',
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
      fabric: '12-gauge 100% extra-fine Italian merino wool spun in Biella.',
      fitNote: 'Slightly relaxed shoulder with neat waist ribbing.',
      care: 'Hand wash cold; dry flat away from direct heat.',
      swatches: [
        { name: 'Bordeaux', hex: '#5D1E27', image: '/src/assets/images/women_prod_merino_knit_1795791118987.jpg', mediaFilter: '' },
        { name: 'Espresso Plum', hex: '#382226', image: '/src/assets/images/women_prod_merino_knit_1795791118987.jpg', mediaFilter: 'brightness(0.72) contrast(1.12) saturate(0.78)', isColorPreview: true },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400100001, a: true, o: ['XXS'] },
        { id: 58100400100002, a: true, o: ['XS'] },
        { id: 58100400100003, a: true, o: ['S'] },
        { id: 58100400100004, a: true, o: ['M'] },
        { id: 58100400100005, a: true, o: ['L'] },
      ],
      url: '/products/w-burgundy-merino-knit',
    },
    {
      id: 'w-oatmeal-cardigan',
      sku: 'ATL-WKN-042',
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
      fabric: '70% fine merino, 30% Inner Mongolian cashmere with carved horn buttons.',
      fitNote: 'Draped boxy cardigan designed for effortless open or buttoned styling.',
      care: 'Dry clean or gentle cold hand wash flat.',
      swatches: [
        { name: 'Heather Oatmeal', hex: '#C8BEB0', image: '/src/assets/images/women_prod_cardigan_1795791186237.jpg', mediaFilter: '' },
        { name: 'Warm Stone', hex: '#A59B8C', image: '/src/assets/images/women_prod_cardigan_1795791186237.jpg', mediaFilter: 'brightness(0.86) saturate(0.8) contrast(1.06)', isColorPreview: true },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400200001, a: true, o: ['XXS'] },
        { id: 58100400200002, a: true, o: ['XS'] },
        { id: 58100400200003, a: true, o: ['S'] },
        { id: 58100400200004, a: true, o: ['M'] },
        { id: 58100400200005, a: true, o: ['L'] },
      ],
      url: '/products/w-oatmeal-cardigan',
    },
    {
      id: 'w-charcoal-blazer',
      sku: 'ATL-WKN-043',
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
      fabric: '420gsm melange virgin wool canvas with horsehair chest interlining and Bemberg lining.',
      fitNote: 'Intentionally oversized boxy tailoring. Size down once for closer shoulders.',
      care: 'Dry clean only; hang on wide wooden shoulder hanger.',
      swatches: [
        { name: 'Charcoal Melange', hex: '#3B3B3D', image: '/src/assets/images/women_prod_blazer_1795791235307.jpg', mediaFilter: '' },
        { name: 'Warm Taupe Wool', hex: '#7A7164', image: '/src/assets/images/women_prod_blazer_1795791235307.jpg', mediaFilter: 'sepia(0.32) saturate(0.85) brightness(1.16)', isColorPreview: true },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400300001, a: true, o: ['XXS'] },
        { id: 58100400300002, a: true, o: ['XS'] },
        { id: 58100400300003, a: true, o: ['S'] },
        { id: 58100400300004, a: true, o: ['M'] },
        { id: 58100400300005, a: true, o: ['L'] },
      ],
      url: '/products/w-charcoal-blazer',
    },
    {
      id: 'w-olive-trench',
      sku: 'ATL-WKN-044',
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
      fabric: 'High-density PFC-free water-repellent organic cotton gabardine with storm flap.',
      fitNote: 'Sweeping raglan sleeve cut for layering effortlessly over blazers and thick knits.',
      care: 'Dry clean only; re-proof annually.',
      swatches: [
        { name: 'Olive Taupe', hex: '#6B6554', image: '/src/assets/images/women_prod_trench_1795791235987.jpg', mediaFilter: '' },
        { name: 'Charcoal Gabardine', hex: '#3B3B3D', image: '/src/assets/images/women_prod_trench_1795791235987.jpg', mediaFilter: 'grayscale(0.92) brightness(0.72) contrast(1.15)', isColorPreview: true },
      ],
      sizes: ['XXS', 'XS', 'S', 'M', 'L'],
      variants: [
        { id: 58100400400001, a: true, o: ['XXS'] },
        { id: 58100400400002, a: true, o: ['XS'] },
        { id: 58100400400003, a: true, o: ['S'] },
        { id: 58100400400004, a: true, o: ['M'] },
        { id: 58100400400005, a: true, o: ['L'] },
      ],
      url: '/products/w-olive-trench',
    },

    // 05. Women's Bags & Accessories
    {
      id: 'w-taupe-tote',
      sku: 'ATL-WAC-051',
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
      fabric: 'Full-grain Italian drum-dyed pebbled calfskin lined in unbleached cotton canvas.',
      fitNote: 'Fits 14-inch laptop cleanly; drop handle rests comfortably over trench shoulders.',
      care: 'Protect from rain and store stuffed inside cotton dust bag.',
      swatches: [
        { name: 'Warm Taupe', hex: '#8C7D6B', image: '/src/assets/images/women_prod_tote_bag_1795791237013.jpg', mediaFilter: '' },
        { name: 'Stone Pebbled', hex: '#C5BDB0', image: '/src/assets/images/women_prod_tote_bag_1795791237013.jpg', mediaFilter: 'saturate(0.45) brightness(1.16) contrast(0.96)', isColorPreview: true },
      ],
      sizes: ['One Size'],
      variants: [{ id: 58100500100001, a: true, o: ['One Size'] }],
      url: '/products/w-taupe-tote',
    },
  ],
};

export const ALL_COLLECTION_ITEMS = [...CATALOG_DATA.womenItems, ...CATALOG_DATA.items];

export function getLookSlug(look) {
  if (!look) return '';
  if (look.slug) return look.slug;
  return String(look.name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getProductById(id) {
  return ALL_COLLECTION_ITEMS.find((it) => it.id === id) || null;
}

export function getSwatchForItem(item, colorName = '') {
  if (!item || !Array.isArray(item.swatches) || item.swatches.length === 0) return null;
  if (!colorName) return item.swatches[0];
  return item.swatches.find((sw) => sw.name === colorName) || item.swatches[0];
}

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
      const hay = `${item.name} ${item.type || ''} ${item.brand || ''} ${item.category || ''} ${item.gender || ''} ${item.fabric || ''} ${item.sku || ''}`.toLowerCase();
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

export function computeCartSummary(
  entries,
  variantMap,
  looks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks],
  discountRate = FULL_LOOK_DISCOUNT_RATE
) {
  const rate = Number.isFinite(discountRate) && discountRate > 0 && discountRate < 1 ? discountRate : FULL_LOOK_DISCOUNT_RATE;
  const { count, subtotal } = computeBagTotals(entries, variantMap);
  const itemQtyByProduct = new Map();
  const byId = new Map(ALL_COLLECTION_ITEMS.map((it) => [it.id, it]));

  for (const entry of entries) {
    if (!entry || !Number.isSafeInteger(entry.quantity) || entry.quantity < 1) continue;
    const found = variantMap.get(entry.id);
    if (!found) continue;
    const prev = itemQtyByProduct.get(found.item.id) || 0;
    itemQtyByProduct.set(found.item.id, prev + entry.quantity);
  }

  // Greedy match complete looks with highest subtotal first without double-discounting shared items
  const remainingQty = new Map(itemQtyByProduct);
  const sortedLooks = [...looks].sort((a, b) => {
    const aSum = a.products.reduce((s, id) => s + ((byId.get(id) && byId.get(id).price) || 0), 0);
    const bSum = b.products.reduce((s, id) => s + ((byId.get(id) && byId.get(id).price) || 0), 0);
    return bSum - aSum;
  });

  const matchedLooks = [];
  let bundleDiscount = 0;

  for (const look of sortedLooks) {
    let minAvail = Infinity;
    for (const prodId of look.products) {
      const avail = remainingQty.get(prodId) || 0;
      if (avail < minAvail) minAvail = avail;
    }
    if (minAvail > 0 && Number.isFinite(minAvail)) {
      const lookSubtotal = look.products.reduce((s, id) => s + ((byId.get(id) && byId.get(id).price) || 0), 0);
      const unitSavings = Math.round(lookSubtotal * rate * 100) / 100;
      const totalSavings = Math.round(unitSavings * minAvail * 100) / 100;
      bundleDiscount = Math.round((bundleDiscount + totalSavings) * 100) / 100;
      matchedLooks.push({
        slug: getLookSlug(look),
        name: look.name,
        gender: look.gender,
        sets: minAvail,
        savings: totalSavings,
      });
      for (const prodId of look.products) {
        remainingQty.set(prodId, (remainingQty.get(prodId) || 0) - minAvail);
      }
    }
  }

  const finalTotal = Math.max(0, Math.round((subtotal - bundleDiscount) * 100) / 100);
  return {
    count,
    subtotal,
    bundleDiscount,
    finalTotal,
    matchedLooks,
    discountRate: rate,
  };
}

export function getRecommendedDefaultVariant(item) {
  if (!item || !Array.isArray(item.variants)) return null;
  const avail = item.variants.filter((v) => v && v.a);
  if (avail.length === 0) return null;
  return avail[Math.floor(avail.length / 2)] || avail[0];
}

export function updateBagEntryVariant(entries, entryIndex, nextVariantId, variantMap) {
  if (!Array.isArray(entries) || entryIndex < 0 || entryIndex >= entries.length) {
    return Array.isArray(entries) ? entries.map((e) => ({ ...e })) : [];
  }
  const current = entries[entryIndex];
  const curFound = current ? variantMap.get(current.id) : null;
  const nextFound = variantMap.get(nextVariantId);
  if (!current || !curFound || !nextFound || !nextFound.variant || !nextFound.variant.a) {
    return entries.map((e) => ({ ...e }));
  }
  if (curFound.item.id !== nextFound.item.id) {
    return entries.map((e) => ({ ...e }));
  }
  if (current.id === nextVariantId) {
    return entries.map((e) => ({ ...e }));
  }

  const nextColor = typeof current.color === 'string' ? current.color : '';
  const result = [];
  let merged = false;
  for (let i = 0; i < entries.length; i++) {
    const row = entries[i];
    if (i === entryIndex) continue;
    if (!merged && row && row.id === nextVariantId && (row.color || '') === nextColor) {
      result.push({
        ...row,
        quantity: Math.min(20, (row.quantity || 1) + (current.quantity || 1)),
      });
      merged = true;
    } else if (row) {
      result.push({ ...row });
    }
  }
  if (!merged) {
    result.splice(entryIndex, 0, {
      ...current,
      id: nextVariantId,
      color: nextColor,
    });
  }
  return result;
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

export function computeLookBundlePricing(itemIds, items = ALL_COLLECTION_ITEMS, discountRate = FULL_LOOK_DISCOUNT_RATE) {
  const rate = Number.isFinite(discountRate) && discountRate > 0 && discountRate < 1 ? discountRate : FULL_LOOK_DISCOUNT_RATE;
  const byId = new Map(items.map((it) => [it.id, it]));
  let subtotal = 0;
  for (const id of itemIds) {
    const item = byId.get(id);
    if (!item) {
      throw new Error(`Unknown product id: ${id}`);
    }
    subtotal += item.price;
  }
  const bundleTotal = Math.round(subtotal * (1 - rate) * 100) / 100;
  return { subtotal, bundleTotal, discountRate: rate };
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
