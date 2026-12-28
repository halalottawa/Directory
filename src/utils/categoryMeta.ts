import { CATEGORIES, LISTING_TYPES, CUISINES } from '../constants';
import { normalizeSubcategorySlug } from './url';
import { RESTAURANT_AREA_SLUGS } from './geo';

export const AREA_SLUGS = RESTAURANT_AREA_SLUGS;

export type CategoryPageKind = 'all' | 'main' | 'area' | 'cuisine' | 'food_style' | 'unknown';

export interface CategoryPageMeta {
  canonicalPath: string;
  formattedCategory: string;
  kind: CategoryPageKind;
  isValid: boolean;
  isUnderRestaurants: boolean;
  isLocationCategory: boolean;
  h1: string;
  title: string;
  description: string;
}

export interface EditableCategoryPageItem {
  path: string;
  label: string;
  group: 'Main Categories' | 'Areas & Neighbourhoods' | 'Cuisines' | 'Food Styles';
}

/** Current month and year in Ottawa time, e.g. "December 2026", used at the end of category page titles. */
export function getTitleMonthYear(date: Date = new Date()): string {
  try {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Toronto' });
  } catch {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
}

export function normalizeCategoryCompare(val: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/&/g, '')
    .replace(/\s+/g, ' ');
}

export function countWords(text: string): number {
  const trimmed = String(text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function getCategoryPageMeta(rawPath: string): CategoryPageMeta {
  let cleanPath = String(rawPath || '/').trim().split('?')[0].split('#')[0];
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    // Keep as-is if malformed
  }
  if (!cleanPath.startsWith('/')) cleanPath = '/' + cleanPath;
  if (cleanPath.length > 1 && cleanPath.endsWith('/')) {
    cleanPath = cleanPath.slice(0, -1);
  }

  const parts = cleanPath.split('/').filter(Boolean);
  const p0 = (parts[0] || '').toLowerCase();
  const isUnderRestaurants = p0 === 'restaurants';

  if (parts.length === 1 && p0 === 'listings') {
    const h1 = 'All Halal Listings in Ottawa';
    return {
      canonicalPath: '/listings',
      formattedCategory: 'Listings',
      kind: 'all',
      isValid: true,
      isUnderRestaurants: false,
      isLocationCategory: false,
      h1,
      title: `All Halal Listings in Ottawa - ${getTitleMonthYear()}`,
      description: 'The full Halal Ottawa directory in one list: every mosque, halal grocery store, butcher, Islamic school, organization and restaurant we list in Ottawa and Gatineau.',
    };
  }

  const rawSegment = parts.length === 1 ? parts[0] : parts.length === 2 && isUnderRestaurants ? parts[1] : '';
  const cleanSpaceSlug = normalizeCategoryCompare(rawSegment.replace(/-/g, ' '));
  const slugCandidate = normalizeSubcategorySlug(rawSegment);

  const matchedMainCategory = CATEGORIES.find(
    (c) => normalizeCategoryCompare(c) === cleanSpaceSlug || normalizeSubcategorySlug(c) === slugCandidate
  );

  if (parts.length === 1 && matchedMainCategory) {
    const canonicalPath = `/${normalizeSubcategorySlug(matchedMainCategory)}`;
    let h1 = `Halal ${matchedMainCategory} in Ottawa`;
    let description = `Explore verified halal ${matchedMainCategory.toLowerCase()} in Ottawa. Find addresses, hours, contact info, and community reviews.`;

    if (matchedMainCategory === 'Restaurants') {
      h1 = 'Halal Restaurants in Ottawa';
      description = 'Find the best halal restaurants in Ottawa, from shawarma and Lebanese grills to Turkish, Afghan and Pakistani kitchens, all with no pork and no alcohol.';
    } else if (matchedMainCategory === 'Mosques') {
      h1 = 'Mosques in Ottawa';
      description = 'Find a mosque in Ottawa near you, from large Islamic centres to small musallas, with addresses, phone numbers and opening hours for every masjid.';
    } else if (matchedMainCategory === 'Grocery') {
      h1 = 'Halal Grocery Stores in Ottawa';
      description = 'Find halal grocery stores in Ottawa, from Middle Eastern and Arabic markets to African and South Asian grocers, most with a halal meat counter.';
    } else if (matchedMainCategory === 'Clothing') {
      h1 = 'Islamic Clothing in Ottawa';
      description = 'Where to buy Islamic clothing in Ottawa: modest clothing stores for abayas, hijabs, jilbabs and thobes, with addresses, opening hours and phone numbers.';
    } else if (matchedMainCategory === 'Schools') {
      h1 = 'Islamic Schools in Ottawa';
      description = 'Compare Islamic schools in Ottawa, from full-time private schools teaching the Ontario curriculum to weekend Quran, hifz and Arabic programs.';
    } else if (matchedMainCategory === 'Butchers') {
      h1 = 'Halal Butchers in Ottawa';
      description = 'Find halal butchers and halal meat in Ottawa: fresh halal beef, lamb, goat and chicken, cuts to order, Eid orders, opening hours and phone numbers.';
    } else if (matchedMainCategory === 'Organizations') {
      h1 = 'Muslim Organizations in Ottawa';
      description = 'Find Muslim organizations in Ottawa, from Islamic centres with youth, family and education programs to food banks, charities and funeral services.';
    }

    return {
      canonicalPath,
      formattedCategory: matchedMainCategory,
      kind: 'main',
      isValid: true,
      isUnderRestaurants: canonicalPath === '/restaurants',
      isLocationCategory: false,
      h1,
      // Category titles: "<H1> - <Month Year>" (grocery keeps its original wording).
      // Grocery keeps its original wording; Butchers and Clothing add their second keyword.
      title: matchedMainCategory === 'Grocery'
        ? `Halal Grocery in Ottawa - ${getTitleMonthYear()}`
        : matchedMainCategory === 'Butchers'
          ? `Halal Butchers & Halal Meat in Ottawa - ${getTitleMonthYear()}`
          : matchedMainCategory === 'Clothing'
            ? `Islamic & Modest Clothing in Ottawa - ${getTitleMonthYear()}`
            : `${h1} - ${getTitleMonthYear()}`,
      description,
    };
  }

  if (parts.length === 2 && isUnderRestaurants) {
    let normalizedSubSlug = slugCandidate;
    if (normalizedSubSlug === 'cafe') normalizedSubSlug = 'cafes';
    if (normalizedSubSlug === 'afghan') normalizedSubSlug = 'afghani';

    const areaMap: Record<string, string> = {
      orleans: 'Orleans',
      kanata: 'Kanata',
      barrhaven: 'Barrhaven',
      downtown: 'Downtown',
      nepean: 'Nepean',
      gloucester: 'Gloucester',
      vanier: 'Vanier',
      'alta-vista': 'Alta Vista',
      'south-keys': 'South Keys',
    };

    if (areaMap[normalizedSubSlug]) {
      const areaLabel = areaMap[normalizedSubSlug];
      const h1 =
        normalizedSubSlug === 'downtown'
          ? 'Halal Restaurants in Downtown Ottawa'
          : `Halal Restaurants in ${areaLabel}`;
      const title =
        normalizedSubSlug === 'downtown'
          ? `Halal Restaurants in Downtown Ottawa - ${getTitleMonthYear()}`
          : `Halal Restaurants in ${areaLabel}, Ottawa - ${getTitleMonthYear()}`;
      return {
        canonicalPath: `/restaurants/${normalizedSubSlug}`,
        formattedCategory: areaLabel,
        kind: 'area',
        isValid: true,
        isUnderRestaurants: true,
        isLocationCategory: true,
        h1,
        title,
        description: `Find halal restaurants in ${normalizedSubSlug === 'downtown' ? 'downtown Ottawa' : `${areaLabel}, Ottawa`}, all with no pork and no alcohol. Compare cuisines, opening hours, addresses and phone numbers.`,
      };
    }

    const matchedCuisine = CUISINES.find(
      (c) => normalizeSubcategorySlug(c) === normalizedSubSlug || normalizeCategoryCompare(c) === cleanSpaceSlug
    );
    if (matchedCuisine) {
      const h1 = `Halal ${matchedCuisine} Restaurants in Ottawa`;
      return {
        canonicalPath: `/restaurants/${normalizeSubcategorySlug(matchedCuisine)}`,
        formattedCategory: matchedCuisine,
        kind: 'cuisine',
        isValid: true,
        isUnderRestaurants: true,
        isLocationCategory: false,
        h1,
        title: `${h1} - ${getTitleMonthYear()}`,
        description: `Find halal ${matchedCuisine} restaurants in Ottawa, all halal with no pork and no alcohol, with opening hours, addresses and phone numbers.`,
      };
    }

    const matchedType = LISTING_TYPES.find((t) => {
      const typeSlug = normalizeSubcategorySlug(t);
      const typeNorm = normalizeCategoryCompare(t);
      return (
        typeSlug === normalizedSubSlug ||
        typeNorm === cleanSpaceSlug ||
        (cleanSpaceSlug === 'sandwiches' && typeNorm === 'sandwiches subs') ||
        (cleanSpaceSlug === 'smoothies' && typeNorm === 'juice smoothies')
      );
    });
    if (matchedType) {
      const h1 = `Halal ${matchedType} in Ottawa`;
      return {
        canonicalPath: `/restaurants/${normalizeSubcategorySlug(matchedType)}`,
        formattedCategory: matchedType,
        kind: 'food_style',
        isValid: true,
        isUnderRestaurants: true,
        isLocationCategory: false,
        h1,
        title: `${h1} - ${getTitleMonthYear()}`,
        description: `Find halal ${matchedType.toLowerCase()} in Ottawa at halal places with no pork and no alcohol, with opening hours, addresses and phone numbers.`,
      };
    }
  }

  const fallbackFormatted = rawSegment
    ? rawSegment
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
    : 'Directory';
  return {
    canonicalPath: cleanPath,
    formattedCategory: fallbackFormatted,
    kind: 'unknown',
    isValid: false,
    isUnderRestaurants,
    isLocationCategory: false,
    h1: `Halal ${fallbackFormatted} in Ottawa`,
    title: `Halal ${fallbackFormatted} in Ottawa - ${getTitleMonthYear()}`,
    description: `Explore verified halal ${fallbackFormatted.toLowerCase()} in Ottawa on Halal Ottawa.`,
  };
}

export function getAllEditableCategoryPages(): EditableCategoryPageItem[] {
  const items: EditableCategoryPageItem[] = [];

  for (const cat of CATEGORIES) {
    items.push({
      path: `/${normalizeSubcategorySlug(cat)}`,
      label: cat,
      group: 'Main Categories',
    });
  }

  const areaLabels: Record<(typeof AREA_SLUGS)[number], string> = {
    orleans: 'Orléans',
    kanata: 'Kanata',
    barrhaven: 'Barrhaven',
    downtown: 'Downtown Ottawa',
    nepean: 'Nepean',
    gloucester: 'Gloucester',
    vanier: 'Vanier',
    'alta-vista': 'Alta Vista',
    'south-keys': 'South Keys',
  };
  for (const slug of AREA_SLUGS) {
    items.push({
      path: `/restaurants/${slug}`,
      label: areaLabels[slug],
      group: 'Areas & Neighbourhoods',
    });
  }

  for (const cuisine of CUISINES) {
    items.push({
      path: `/restaurants/${normalizeSubcategorySlug(cuisine)}`,
      label: cuisine,
      group: 'Cuisines',
    });
  }

  for (const type of LISTING_TYPES) {
    items.push({
      path: `/restaurants/${normalizeSubcategorySlug(type)}`,
      label: type,
      group: 'Food Styles',
    });
  }

  return items;
}
