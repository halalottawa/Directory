/** Quick links under the homepage search box: food styles not already in the category tiles. */
export const HOME_QUICK_LINKS: { label: string; path: string; desktopOnly?: boolean }[] = [
  { label: 'Shawarma', path: '/restaurants/shawarma' },
  { label: 'Burgers', path: '/restaurants/burgers' },
  { label: 'Poutine', path: '/restaurants/poutine' },
  { label: 'Bakery', path: '/restaurants/bakery' },
  { label: 'Cafés', path: '/restaurants/cafes' },
  { label: 'Breakfast', path: '/restaurants/breakfast', desktopOnly: true },
  { label: 'Fried Chicken', path: '/restaurants/fried-chicken', desktopOnly: true },
  { label: 'Pizza', path: '/restaurants/pizza', desktopOnly: true },
]

/** Hero subtitle under the H1. */
export function getHomeHeroSubtitle(_totalCount?: number | null): string {
  return 'Discover verified Halal restaurants, cafés, mosques, and local community news';
}

export const HOME_HERO_SECTION_CLASS =
  'relative w-full flex flex-col justify-center items-center px-4 py-12 md:py-16 min-h-[340px] md:min-h-[420px] mb-8 md:mb-10';

export const HOME_QUICK_LINK_CLASS =
  'items-center min-h-[40px] px-3.5 rounded-full bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors';

export const HOME_QUICK_LINK_DESKTOP_ONLY_CLASS = 'hidden sm:inline-flex';

export const HOME_SEARCH_BUTTON_CLASS =
  'shrink-0 mr-2 w-11 h-11 inline-flex items-center justify-center rounded-full text-gray-500 hover:text-[#e90b35] hover:bg-red-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e90b35]';
