export const SIZE_GUIDE_CHARTS = {
  footwear: {
    id: 'footwear',
    label: 'Footwear',
    note: 'All footwear options in the runway lookbook are listed in EU sizing.',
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
  apparel: {
    id: 'apparel',
    label: 'Apparel',
    note: 'Body measurements for tops, hoodies, and sweatshirts.',
    columns: ['Size', 'US / Alpha', 'EU / IT', 'UK', 'Chest (in)', 'Chest (cm)'],
    rows: [
      ['S', '36', '46', '36', '35–37.5', '88–96'],
      ['M', '38–40', '48–50', '38–40', '37.5–41', '96–104'],
      ['L', '42–44', '52–54', '42–44', '41–44', '104–112'],
      ['XL', '46', '56', '46', '44–48.5', '112–124'],
    ],
  },
};

export function resolveSizeGuideCategory(hint) {
  const normalized = String(hint || '').trim().toLowerCase();
  if (normalized === 'footwear' || normalized === 'shoes' || normalized.includes('shoe')) {
    return 'footwear';
  }
  return 'apparel';
}

export function getSizeGuideChart(category) {
  return SIZE_GUIDE_CHARTS[category] || SIZE_GUIDE_CHARTS.apparel;
}
