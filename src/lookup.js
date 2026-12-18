// Food lookup: the app's own code asks Open Food Facts, a free food database. Gemini never calls it.
// Only the food name you asked about is sent.
export const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';

const NUTRIENTS = {
  energy_kcal: 'energy-kcal_100g',
  sugars_g: 'sugars_100g',
  fat_g: 'fat_100g',
  saturated_fat_g: 'saturated-fat_100g',
  proteins_g: 'proteins_100g',
  salt_g: 'salt_100g',
};

export function buildLookupUrl(name) {
  const params = new URLSearchParams({
    search_terms: String(name ?? '').trim(),
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '1',
    fields: 'product_name,brands,nutriments',
  });
  return `${SEARCH_URL}?${params}`;
}

export function readProduct(body) {
  const product = body?.products?.[0];
  if (!product) return null;
  const per100g = {};
  for (const [label, field] of Object.entries(NUTRIENTS)) {
    const value = Number(product.nutriments?.[field]);
    if (Number.isFinite(value)) per100g[label] = Math.round(value * 10) / 10;
  }
  return { name: product.product_name || 'Unknown product', brand: product.brands || '', per100g };
}

export async function lookupFood(name, fetchImpl = globalThis.fetch) {
  if (!String(name ?? '').trim()) return { found: false, message: 'No food name was given.' };
  try {
    const response = await fetchImpl(buildLookupUrl(name));
    if (!response.ok) return { found: false, message: "Open Food Facts didn't answer. Try again later." };
    const product = readProduct(await response.json());
    if (!product) return { found: false, message: `Open Food Facts has no product called "${name}".` };
    return { found: true, source: 'Open Food Facts, per 100 g', ...product };
  } catch {
    return { found: false, message: "Couldn't reach Open Food Facts. Check your internet." };
  }
}
