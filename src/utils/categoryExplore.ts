// "Explore more ... in Ottawa" card shown at the bottom of every listing page.
// Each listing links back to its main category page with the category's target keyword.

export type CategoryExploreIcon = 'utensils' | 'cart' | 'beef' | 'moon' | 'school' | 'shirt' | 'users';

export interface CategoryExploreInfo {
  path: string;
  label: string; // e.g. "halal restaurants"
  icon: CategoryExploreIcon;
}

const CATEGORY_EXPLORE_MAP: Record<string, CategoryExploreInfo> = {
  restaurants: { path: '/restaurants', label: 'halal restaurants', icon: 'utensils' },
  grocery: { path: '/grocery', label: 'halal grocery stores', icon: 'cart' },
  butchers: { path: '/butchers', label: 'halal butchers', icon: 'beef' },
  mosques: { path: '/mosques', label: 'mosques', icon: 'moon' },
  schools: { path: '/schools', label: 'Islamic schools', icon: 'school' },
  clothing: { path: '/clothing', label: 'Islamic clothing stores', icon: 'shirt' },
  organizations: { path: '/organizations', label: 'Muslim organizations', icon: 'users' },
};

const normalizeKey = (value: unknown): string =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');

/** Returns the explore-card info for a listing's main (first recognised) category. */
export function getCategoryExploreInfo(category: unknown): CategoryExploreInfo & { key: string } {
  const list = Array.isArray(category) ? category : [category];
  for (const c of list) {
    const key = normalizeKey(c);
    if (CATEGORY_EXPLORE_MAP[key]) return { key, ...CATEGORY_EXPLORE_MAP[key] };
  }
  return { key: 'restaurants', ...CATEGORY_EXPLORE_MAP.restaurants };
}

export function getCategoryExploreTitle(info: CategoryExploreInfo): string {
  return `Explore more ${info.label} in Ottawa`;
}

export function getCategoryExploreSubtitle(info: CategoryExploreInfo, count?: number): string {
  return count && count > 0
    ? `Browse all ${count} ${info.label} across Ottawa.`
    : `Browse all ${info.label} across Ottawa.`;
}

/** Inner SVG markup (lucide icons) so the server-rendered card matches the React one. */
export const CATEGORY_EXPLORE_ICON_PATHS: Record<CategoryExploreIcon, string> = {
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
  beef: '<path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6 2.19 4.5a6.48 6.48 0 0 1-2.29 7.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  school: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
};
