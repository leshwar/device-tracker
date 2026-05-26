/**
 * Online Device Search Service
 *
 * Multi-source search combining:
 *   1. Local curated knowledge base (most reliable, hand-verified specs)
 *   2. Wikidata entity search (finds specific device models by name)
 *   3. Wikipedia article search + summary extraction
 *
 * Brand logos are handled client-side via Brandfetch CDN.
 */

import { lookupDevice as localLookup } from './deviceInfo.js';

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';

// ─── Wikipedia helpers ──────────────────────────────────────────────────────

async function searchWikipedia(query) {
  const params = new URLSearchParams({
    action: 'query', list: 'search', srsearch: query,
    srnamespace: '0', srlimit: '10', format: 'json', origin: '*',
  });
  const res = await fetch(`${WIKI_API}?${params}`, {
    headers: { 'User-Agent': 'DeviceTracker/1.0' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.query?.search || [];
}

async function getWikiSummary(title) {
  const encoded = encodeURIComponent(title);
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
    { headers: { 'User-Agent': 'DeviceTracker/1.0' } },
  );
  if (!res.ok) return null;
  return res.json();
}

// ─── Wikidata helpers ───────────────────────────────────────────────────────

/**
 * Search Wikidata for entities matching the query.
 * Returns structured results with labels and descriptions.
 */
async function searchWikidata(query) {
  const params = new URLSearchParams({
    action: 'wbsearchentities', search: query,
    language: 'en', limit: '8', format: 'json', origin: '*',
  });
  try {
    const res = await fetch(`${WIKIDATA_API}?${params}`, {
      headers: { 'User-Agent': 'DeviceTracker/1.0' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.search || []).map((e) => ({
      id: e.id,
      label: e.label,
      description: e.description || '',
    }));
  } catch (_e) {
    return [];
  }
}

/**
 * Get basic claims from a Wikidata entity (manufacturer, inception date, etc.)
 */
async function getWikidataClaims(entityId) {
  const params = new URLSearchParams({
    action: 'wbgetentities', ids: entityId, props: 'claims|labels',
    languages: 'en', format: 'json', origin: '*',
  });
  try {
    const res = await fetch(`${WIKIDATA_API}?${params}`, {
      headers: { 'User-Agent': 'DeviceTracker/1.0' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.entities?.[entityId] || null;
  } catch (_e) {
    return null;
  }
}

/**
 * Extract useful info from Wikidata claims.
 */
function parseWikidataClaims(entity) {
  if (!entity?.claims) return {};
  const claims = entity.claims;
  const info = {};

  // P580 = start time (release date)
  const startTime = claims.P580?.[0]?.mainsnak?.datavalue?.value?.time;
  // P571 = inception
  const inception = claims.P571?.[0]?.mainsnak?.datavalue?.value?.time;
  const dateStr = startTime || inception;
  if (dateStr) {
    const m = dateStr.match(/\+(\d{4})-(\d{2})/);
    if (m) info.releaseDate = `${m[1]}-${m[2]}`;
  }

  // P176 = manufacturer (entity ref)
  const mfr = claims.P176?.[0]?.mainsnak?.datavalue?.value?.id;
  if (mfr) info.manufacturerId = mfr;

  // P2284 = price
  const price = claims.P2284?.[0]?.mainsnak?.datavalue?.value?.amount;
  if (price) info.price = parseFloat(price.replace('+', ''));

  return info;
}

// ─── Query generation ───────────────────────────────────────────────────────

/**
 * Generate multiple search query variations to improve hit rate.
 * e.g., "MacBook Pro 16 inch M1 Pro" → also try "MacBook Pro M1 Pro", "MacBook Pro 16-inch"
 */
function generateQueryVariations(query) {
  const variations = [query];
  const q = query.toLowerCase();

  // Remove size info like "65 inch" or "16-inch" for a broader search
  const withoutSize = query.replace(/\s*\d+[\s-]*(inch|"|″)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
  if (withoutSize !== query && withoutSize.length > 3) variations.push(withoutSize);

  // Remove year info like "(2024)" or "2024"
  const withoutYear = query.replace(/\s*\(?\d{4}\)?\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (withoutYear !== query && withoutYear.length > 3) variations.push(withoutYear);

  // For TV: add "OLED" or "TV" if not present
  if (/\b(lg|samsung|sony|tcl|hisense|vizio)\b/i.test(q) && !/\b(tv|oled|qled|television)\b/i.test(q)) {
    variations.push(`${query} TV`);
  }

  return [...new Set(variations)];
}

// ─── Spec parsing and categorization ────────────────────────────────────────

function parseSpecsFromText(text, category) {
  const specs = {};
  if (!text) return specs;

  const patterns = {
    processor: /(?:powered by|features?|uses?|equipped with|chip|processor|soc|cpu)[:\s]+([A-Za-z0-9\s]+(?:chip|processor|bionic|pro|max|ultra|gen\s*\d|snapdragon|tensor|dimensity|exynos|a\d+)[A-Za-z0-9\s]*)/i,
    display: /(\d+\.?\d*[\s-]?(?:inch|mm|cm)[^.]*(?:display|screen|OLED|LCD|AMOLED|Retina|IPS|TFT|LTPO))/i,
    camera: /(\d+[\s]?(?:MP|megapixel)[^.]*(?:camera|sensor|lens))/i,
    battery: /(\d{3,5}\s*mAh)/i,
    ram: /(\d+\s*GB\s*(?:RAM|LPDDR|DDR|unified memory|of RAM))/i,
    storage: /(\d+\s*(?:GB|TB)\s*(?:SSD|storage|flash|NVMe|eMMC|internal))/i,
    os: /((?:iOS|iPadOS|Android|macOS|Windows|SteamOS|tvOS|watchOS|Tizen|webOS)\s*\d*\.?\d*\s*\w*)/i,
    weight: /(?:weigh[ts]?|weighing)\s*(?:about\s*)?(\d+\.?\d*\s*(?:g|kg|grams?|kilograms?|lbs?|pounds?|ounces?))/i,
    resolution: /((?:\d{3,5}\s*[×x]\s*\d{3,5})\s*(?:pixels?)?)/i,
  };

  for (const [key, pattern] of Object.entries(patterns)) {
    const match = text.match(pattern);
    if (match) {
      specs[key] = match[1].trim().replace(/\s+/g, ' ');
    }
  }

  return specs;
}

function inferCategory(title, text) {
  const combined = `${title} ${text}`.toLowerCase();

  if (/\b(laptop|macbook|thinkpad|chromebook|notebook|xps|spectre|zephyrus|pavilion|inspiron|vivobook)\b/.test(combined)) return 'Laptops';
  if (/\b(iphone|galaxy s\d+|galaxy z|galaxy a\d+|pixel \d+|smartphone|mobile phone|oneplus|xiaomi|redmi|poco|moto g|nothing phone)\b/.test(combined)) return 'Mobiles';
  if (/\b(ipad|galaxy tab|tablet|surface pro|surface go|kindle fire)\b/.test(combined)) return 'Tablets';
  if (/\b(canon eos|nikon z|nikon d\d|sony a[0-9]|sony alpha|fujifilm|mirrorless|dslr|camera body|lumix)\b/.test(combined)) return 'Cameras';
  if (/\b(television|tv|oled tv|qled|neo qled|smart tv|bravia|vizio|roku tv|oled evo)\b/.test(combined)) return 'Televisions';
  if (/\b(playstation|xbox|nintendo|switch|steam deck|ps[345]|gaming console|game boy|wii)\b/.test(combined)) return 'Gaming';
  if (/\b(apple watch|galaxy watch|pixel watch|smartwatch|watch ultra|fitbit|garmin|wearable|watch series)\b/.test(combined)) return 'Wearables';

  return null;
}

function isDeviceArticle(title, snippet) {
  const combined = `${title} ${snippet}`.toLowerCase();
  const deviceKeywords = [
    'phone', 'smartphone', 'laptop', 'computer', 'tablet', 'camera',
    'television', 'tv', 'console', 'macbook', 'iphone', 'ipad', 'galaxy',
    'pixel', 'surface', 'thinkpad', 'playstation', 'xbox', 'nintendo',
    'steam deck', 'canon', 'nikon', 'sony', 'fujifilm', 'display',
    'processor', 'chipset', 'screen', 'megapixel', 'android', 'ios',
    'mobile', 'wireless', 'cellular', 'samsung', 'oneplus', 'xiaomi',
    'series', 'flagship', 'fold', 'flip', 'ultra', 'pro max', 'fe',
    'gaming', 'portable', 'handheld', 'chromebook', 'dell', 'lenovo',
    'snapdragon', 'bionic', 'tensor', 'exynos', 'oled', 'amoled',
    'smartwatch', 'watch', 'wearable', 'apple watch', 'galaxy watch',
    'lg', 'qled', 'bravia', 'vizio', 'hisense', 'tcl',
    'designed by', 'manufactured by', 'developed by', 'produced by',
  ];
  return deviceKeywords.some((kw) => combined.includes(kw));
}

function extractVariantName(query, wikiTitle, extract) {
  const queryLower = query.toLowerCase().trim();
  const titleLower = wikiTitle.toLowerCase().trim();
  if (queryLower === titleLower) return null;

  if (extract) {
    const extractLower = extract.toLowerCase();
    const queryWords = queryLower.split(/\s+/);
    const titleWords = titleLower.split(/\s+/);
    const variantSuffixes = queryWords.filter((w) => !titleWords.includes(w));
    const variantStr = variantSuffixes.join(' ');
    if (variantStr && extractLower.includes(variantStr)) {
      return query.trim();
    }
  }
  return null;
}

// ─── Main search ────────────────────────────────────────────────────────────

/**
 * Main online search function.
 * Combines local curated DB + Wikidata entity search + Wikipedia article search.
 */
export async function searchDevicesOnline(query, category) {
  try {
    const queryVariations = generateQueryVariations(query);

    // Run local lookup, Wikidata search, and Wikipedia search in parallel
    const [localResults, wikidataResults, ...wikiSearchResults] = await Promise.all([
      Promise.resolve(localLookup(query, category)),
      searchWikidata(query),
      ...queryVariations.map((q) => searchWikipedia(q)),
    ]);

    // Merge Wikipedia results from all query variations, dedup by title
    const seenWikiTitles = new Set();
    const allWikiResults = [];
    for (const results of wikiSearchResults) {
      for (const r of results) {
        const key = r.title.toLowerCase();
        if (!seenWikiTitles.has(key)) {
          seenWikiTitles.add(key);
          allWikiResults.push(r);
        }
      }
    }

    const localMap = new Map();
    for (const r of localResults.results) {
      localMap.set(r.name.toLowerCase(), r);
    }

    const results = [];
    const seen = new Set();

    // 1) Add local curated matches first
    for (const local of localResults.results) {
      if (!seen.has(local.name.toLowerCase())) {
        seen.add(local.name.toLowerCase());
        results.push({ ...local, source: 'curated' });
      }
    }

    // 2) Process Wikidata results — these often have specific device models
    //    that Wikipedia doesn't have dedicated pages for
    const wikidataDevices = wikidataResults.filter((wd) => {
      const desc = wd.description.toLowerCase();
      return isDeviceArticle(wd.label, desc) || /\b(model|device|product|designed|phone|watch|laptop|tablet|computer|television)\b/.test(desc);
    });

    for (const wd of wikidataDevices.slice(0, 4)) {
      const key = wd.label.toLowerCase();
      if (seen.has(key)) continue;

      // Try to get Wikipedia summary for this Wikidata entity
      const summary = await getWikiSummary(wd.label);

      const inferredCategory = category || inferCategory(wd.label, `${wd.description} ${summary?.extract || ''}`);
      if (!inferredCategory) continue;

      // Get any additional data from Wikidata claims
      const entity = await getWikidataClaims(wd.id);
      const wdInfo = parseWikidataClaims(entity);

      const parsedSpecs = summary ? parseSpecsFromText(summary.extract || '', inferredCategory) : {};

      seen.add(key);
      results.push({
        name: wd.label,
        brand: extractBrand(wd.label),
        model: wd.label,
        category: inferredCategory,
        specs: Object.keys(parsedSpecs).length > 0 ? parsedSpecs : {},
        software_support_end: '',
        security_support_end: '',
        estimatedValue: null,
        releaseDate: wdInfo.releaseDate || '',
        description: summary?.extract ? summary.extract.substring(0, 300) : wd.description,
        source: 'wikidata',
        wikiUrl: summary?.content_urls?.desktop?.page || '',
      });
    }

    // 3) Process Wikipedia results for additional matches
    const summaryPromises = allWikiResults
      .filter((r) => isDeviceArticle(r.title, r.snippet))
      .slice(0, 6)
      .map(async (r) => {
        const key = r.title.toLowerCase();
        const queryLower = query.toLowerCase().trim();
        const isVariantQuery = key !== queryLower && !seen.has(queryLower);

        if (seen.has(key) && !isVariantQuery) return null;

        const summary = await getWikiSummary(r.title);
        if (!summary) return null;

        const inferredCategory = category || inferCategory(r.title, summary.extract || '');
        if (!inferredCategory) return null;

        const variantName = extractVariantName(query, r.title, summary.extract || '');
        if (seen.has(key) && !variantName) return null;

        let localMatch = null;
        for (const [lk, lv] of localMap) {
          if (key.includes(lk) || lk.includes(key) ||
              r.title.toLowerCase().includes(lv.brand?.toLowerCase() || '___')) {
            localMatch = lv;
            break;
          }
        }

        const parsedSpecs = parseSpecsFromText(summary.extract || '', inferredCategory);
        const displayName = variantName || r.title;

        seen.add(key);
        if (variantName) seen.add(variantName.toLowerCase());

        return {
          name: displayName,
          brand: localMatch?.brand || extractBrand(r.title),
          model: localMatch?.model || displayName,
          category: localMatch?.category || inferredCategory,
          specs: localMatch?.specs || (Object.keys(parsedSpecs).length > 0 ? parsedSpecs : {}),
          software_support_end: localMatch?.software_support_end || '',
          security_support_end: localMatch?.security_support_end || '',
          estimatedValue: localMatch?.estimatedValue || null,
          releaseDate: localMatch?.releaseDate || '',
          description: summary.extract ? summary.extract.substring(0, 300) : '',
          source: localMatch ? 'enriched' : 'wikipedia',
          wikiUrl: summary.content_urls?.desktop?.page || '',
        };
      });

    const wikiDevices = (await Promise.all(summaryPromises)).filter(Boolean);

    // Insert variant matches at top
    const queryLower = query.toLowerCase().trim();
    const variantMatches = wikiDevices.filter((d) => d.name.toLowerCase() === queryLower);
    const otherWiki = wikiDevices.filter((d) => d.name.toLowerCase() !== queryLower);
    results.unshift(...variantMatches);
    results.push(...otherWiki);

    return {
      results: results.slice(0, 10),
      total: results.length,
      source: 'online+local',
    };
  } catch (err) {
    console.error('Online search failed, falling back to local:', err.message);
    return localLookup(query, category);
  }
}

function extractBrand(title) {
  const brands = [
    'Apple', 'Samsung', 'Google', 'Sony', 'Microsoft', 'Nintendo', 'Valve',
    'Dell', 'Lenovo', 'HP', 'ASUS', 'Acer', 'LG', 'Canon', 'Nikon',
    'Fujifilm', 'Panasonic', 'OnePlus', 'Xiaomi', 'Huawei', 'Oppo',
    'Nothing', 'Motorola', 'Vivo', 'Realme', 'Garmin', 'Fitbit',
    'TCL', 'Hisense', 'Vizio', 'Bose',
  ];
  const lower = title.toLowerCase();
  for (const brand of brands) {
    if (lower.includes(brand.toLowerCase())) return brand;
  }
  return title.split(/\s+/)[0] || '';
}
