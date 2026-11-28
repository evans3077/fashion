import { ALL_COLLECTION_ITEMS, CATALOG_DATA, getLookSlug } from './catalog.js';

export function searchAtelierCatalog(
  rawQuery,
  items = ALL_COLLECTION_ITEMS,
  looks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks]
) {
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (!query) {
    return {
      query: '',
      items: [],
      looks: [],
      total: 0,
    };
  }

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const scoredItems = [];
  for (const item of items) {
    const swatchNames = Array.isArray(item.swatches) ? item.swatches.map((s) => s.name).join(' ') : '';
    const titleLower = (item.name || '').toLowerCase();
    const skuLower = (item.sku || '').toLowerCase();
    const hay = `${titleLower} ${item.brand || ''} ${item.type || ''} ${item.fabric || ''} ${item.category || ''} ${item.gender || ''} ${skuLower} ${swatchNames}`.toLowerCase();

    if (!tokens.every((t) => hay.includes(t))) continue;

    let score = 1;
    if (skuLower === query.toLowerCase()) score += 12;
    if (titleLower === query.toLowerCase()) score += 10;
    if (tokens.every((t) => titleLower.includes(t))) score += 5;
    if (titleLower.startsWith(tokens[0])) score += 3;
    scoredItems.push({ item, score });
  }

  scoredItems.sort((a, b) => b.score - a.score || a.item.orderRank - b.item.orderRank);

  const scoredLooks = [];
  looks.forEach((look, rawIdx) => {
    const slug = getLookSlug(look);
    const titleLower = (look.name || '').toLowerCase();
    const hay = `${titleLower} ${look.description || ''} ${look.gender || ''} ${slug}`.toLowerCase();
    if (!tokens.every((t) => hay.includes(t))) return;
    let score = 1;
    if (titleLower.includes(query.toLowerCase())) score += 5;
    scoredLooks.push({
      look,
      slug,
      genderLookIndex: rawIdx % 6,
      score,
    });
  });

  scoredLooks.sort((a, b) => b.score - a.score);

  return {
    query,
    items: scoredItems.map((entry) => entry.item),
    looks: scoredLooks,
    total: scoredItems.length + scoredLooks.length,
  };
}

export function getRelatedLooksForProduct(
  productId,
  looks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks]
) {
  if (!productId) return [];
  const matches = [];
  for (const look of looks) {
    if (Array.isArray(look.products) && look.products.includes(productId)) {
      const genderGroup = look.gender === 'men' ? CATALOG_DATA.looks : CATALOG_DATA.womenLooks;
      const genderLookIndex = Math.max(0, genderGroup.findIndex((entry) => entry.name === look.name));
      matches.push({
        look,
        slug: getLookSlug(look),
        genderLookIndex,
      });
    }
  }
  return matches;
}

export function getComplementaryProducts(
  productId,
  items = ALL_COLLECTION_ITEMS,
  looks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks],
  limit = 4
) {
  const current = items.find((it) => it.id === productId);
  if (!current) return [];
  const byId = new Map(items.map((it) => [it.id, it]));
  const picked = [];
  const seen = new Set([productId]);

  const relatedLooks = getRelatedLooksForProduct(productId, looks);
  for (const rel of relatedLooks) {
    for (const pid of rel.look.products) {
      if (seen.has(pid)) continue;
      const prod = byId.get(pid);
      if (prod) {
        seen.add(pid);
        picked.push(prod);
      }
    }
  }

  for (const candidate of items) {
    if (picked.length >= limit) break;
    if (seen.has(candidate.id)) continue;
    if (candidate.gender === current.gender) {
      seen.add(candidate.id);
      picked.push(candidate);
    }
  }

  return picked.slice(0, limit).sort((a, b) => a.orderRank - b.orderRank);
}
