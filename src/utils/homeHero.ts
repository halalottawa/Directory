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

/** Hero subtitle with the live number of listed places, when known. */
export function getHomeHeroSubtitle(totalCount?: number | null): string {
  const n = typeof totalCount === 'number' && totalCount > 0 ? totalCount : 0;
  return n
    ? `${n} fully halal restaurants, butchers, groceries and mosques · no pork, no alcohol`
    : 'Fully halal restaurants, butchers, groceries and mosques · no pork, no alcohol';
}

export const HOME_HERO_SECTION_CLASS =
  'relative w-full flex flex-col justify-center items-center px-4 py-10 md:py-14 min-h-[300px] md:min-h-[360px] mb-8 md:mb-10';

export const HOME_QUICK_LINK_CLASS =
  'items-center min-h-[40px] px-3.5 rounded-full bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors';

export const HOME_QUICK_LINK_DESKTOP_ONLY_CLASS = 'hidden sm:inline-flex';

export const HOME_SEARCH_BUTTON_CLASS =
  'shrink-0 m-1.5 md:m-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#e90b35] hover:bg-[#c4082c] text-white font-bold text-sm md:text-base px-4 md:px-6 min-h-[44px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#e90b35]';
