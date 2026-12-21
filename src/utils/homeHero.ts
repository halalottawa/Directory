/** Quick links shown under the homepage search box (React page and SSR shell). */
export const HOME_QUICK_LINKS: { label: string; path: string }[] = [
  { label: 'Shawarma', path: '/restaurants/shawarma' },
  { label: 'Pizza', path: '/restaurants/pizza' },
  { label: 'Bakery', path: '/restaurants/bakery' },
  { label: 'Butchers', path: '/butchers' },
  { label: 'Grocery', path: '/grocery' },
  { label: 'Mosques', path: '/mosques' },
];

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
  'inline-flex items-center min-h-[40px] px-3.5 rounded-full bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors';
