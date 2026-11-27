export const SIZE_GUIDE_CHARTS = {
  footwear: {
    id: 'footwear',
    label: 'Footwear',
    note: 'All footwear options in the runway lookbook are listed in EU sizing (Women EU 36–41 · Men EU 40–46).',
    columns: ['EU', 'US Men’s', 'US Women’s', 'UK', 'CM'],
    rows: [
      ['40', '7', '8.5', '6', '25.0'],
      ['41', '8', '9.5', '7', '26.0'],
      ['42', '8.5', '10', '7.5', '26.5'],
      ['43', '9.5', '11', '8.5', '27.5'],
      ['44', '10', '11.5', '9', '28.0'],
      ['45', '11', '12.5', '10', '29.0'],
      ['46', '12', '13.5', '11', '30.0'],
    ],
  },
  'women-footwear': {
    id: 'women-footwear',
    label: 'Women’s Footwear',
    note: 'Women’s atelier footwear runs true to EU sizing.',
    columns: ['EU', 'US Women’s', 'UK', 'CM'],
    rows: [
      ['36', '6', '3.5', '23.0'],
      ['37', '7', '4.5', '23.8'],
      ['38', '8', '5.5', '24.5'],
      ['39', '9', '6.5', '25.2'],
      ['40', '10', '7.5', '26.0'],
      ['41', '11', '8.5', '26.8'],
    ],
  },
  bottoms: {
    id: 'bottoms',
    label: 'Bottoms',
    note: 'Relaxed denim and pleated trouser measurements are listed by waist size.',
    columns: ['Waist', 'US / Alpha', 'EU / IT', 'Waist (in)', 'Waist (cm)', 'Inseam (cm)'],
    rows: [
      ['28', 'XS / S', '44', '28–29', '71–74', '78'],
      ['30', 'S / M', '46', '30–31', '76–79', '79'],
      ['32', 'M', '48', '32–33', '81–84', '80'],
      ['34', 'L', '50', '34–35', '86–89', '81'],
      ['36', 'XL', '52', '36–37', '91–94', '82'],
    ],
  },
  'women-bottoms': {
    id: 'women-bottoms',
    label: 'Women’s Bottoms',
    note: 'High-rise wide trousers, denim, and bias-cut skirts listed by waist size.',
    columns: ['Waist', 'US / Alpha', 'EU / FR', 'Waist (cm)', 'Hip (cm)'],
    rows: [
      ['24', 'XXS / 00', '32', '61–63', '86–88'],
      ['26', 'XS / 2', '34', '65–68', '90–93'],
      ['28', 'S / 4–6', '36–38', '70–73', '95–98'],
      ['30', 'M / 8–10', '40', '75–78', '100–103'],
      ['32', 'L / 12', '42–44', '80–84', '105–109'],
    ],
  },
  apparel: {
    id: 'apparel',
    label: 'Apparel',
    note: 'Body measurements for tops, hoodies, sweatshirts, and adjustable headwear.',
    columns: ['Size', 'US / Alpha', 'EU / IT', 'UK', 'Chest (in)', 'Chest (cm)'],
    rows: [
      ['S', '36', '46', '36', '35–37.5', '88–96'],
      ['M', '38–40', '48–50', '38–40', '37.5–41', '96–104'],
      ['L', '42–44', '52–54', '42–44', '41–44', '104–112'],
      ['XL', '46', '56', '46', '44–48.5', '112–124'],
    ],
  },
  'women-apparel': {
    id: 'women-apparel',
    label: 'Women’s Apparel',
    note: 'Tailored blazers, coats, knitwear, and ribbed base layers.',
    columns: ['Size', 'US', 'EU / FR', 'Bust (cm)', 'Waist (cm)'],
    rows: [
      ['XXS', '00', '32', '78–81', '61–64'],
      ['XS', '0–2', '34', '82–85', '65–68'],
      ['S', '4–6', '36–38', '86–90', '69–73'],
      ['M', '8–10', '40', '91–96', '74–79'],
      ['L', '12–14', '42–44', '97–103', '80–86'],
    ],
  },
};

export function resolveSizeGuideCategory(hint) {
  const normalized = String(hint || '').trim().toLowerCase();
  const isWomen = normalized.includes('women');

  if (normalized.includes('footwear') || normalized.includes('shoe')) {
    return isWomen ? 'women-footwear' : 'footwear';
  }
  if (
    normalized.includes('bottom') ||
    normalized.includes('waist') ||
    normalized.includes('trouser') ||
    normalized.includes('denim') ||
    normalized.includes('skirt') ||
    normalized.includes('short') ||
    normalized.includes('pant')
  ) {
    return isWomen ? 'women-bottoms' : 'bottoms';
  }
  if (isWomen) {
    return 'women-apparel';
  }
  return 'apparel';
}

export function getSizeGuideChart(category) {
  return SIZE_GUIDE_CHARTS[category] || SIZE_GUIDE_CHARTS.apparel;
}
