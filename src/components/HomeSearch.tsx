import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Tag } from 'lucide-react';
import { CATEGORIES, LISTING_TYPES, CUISINES } from '../constants';
import { getListingUrl, normalizeCategoryToSlug, normalizeSubcategorySlug, isListingClosedOrDeleted } from '../utils/url';
import { getApiUrl } from '../utils/platform';
import { HOME_SEARCH_BUTTON_CLASS } from '../utils/homeHero';
import { trackEvent } from '../utils/analytics';
import { useRestaurantSubpageFilter } from '../utils/useRestaurantSubpageCounts';

type Suggestion = {
  key: string;
  kind: 'category' | 'place';
  label: string;
  detail: string;
  path: string;
};

type SearchListing = {
  id: string;
  name: string;
  slug?: string;
  category?: string[] | string;
  suburb?: string;
  address?: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  Restaurants: 'Halal Restaurants',
  Mosques: 'Mosques',
  Organizations: 'Muslim Organizations',
  Grocery: 'Halal Grocery',
  Clothing: 'Islamic Clothing',
  Schools: 'Islamic Schools',
  Butchers: 'Halal Butchers',
};

let listingsCache: SearchListing[] | null = null;
let listingsPromise: Promise<SearchListing[]> | null = null;

function loadListings(): Promise<SearchListing[]> {
  if (listingsCache) return Promise.resolve(listingsCache);
  if (!listingsPromise) {
    listingsPromise = fetch(getApiUrl('/api/listings'))
      .then((r) => (r.ok ? r.json() : { listings: [] }))
      .then((d) => {
        const raw: any[] = Array.isArray(d?.listings) ? d.listings : [];
        listingsCache = raw
          .filter((l) => l && l.name && !isListingClosedOrDeleted(l))
          .map((l) => ({ id: l.id, name: l.name, slug: l.slug, category: l.category, suburb: l.suburb, address: l.address }));
        return listingsCache;
      })
      .catch(() => {
        listingsPromise = null;
        return [];
      });
  }
  return listingsPromise;
}

const fold = (s: string): string =>
  String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const firstCategory = (l: SearchListing): string =>
  Array.isArray(l.category) ? l.category[0] || '' : l.category || '';

interface HomeSearchProps {
  variant: 'hero' | 'app';
}

export const HomeSearch: React.FC<HomeSearchProps> = ({ variant }) => {
  const navigate = useNavigate();
  const isSubpageLinkable = useRestaurantSubpageFilter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [listings, setListings] = useState<SearchListing[]>(listingsCache || []);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const ensureListings = () => {
    if (listingsCache) return;
    loadListings().then(setListings);
  };

  useEffect(() => {
    const onDocDown = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('touchstart', onDocDown);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('touchstart', onDocDown);
    };
  }, []);

  const suggestions = useMemo<Suggestion[]>(() => {
    const q = fold(query);
    if (q.length < 2) return [];

    const topics: Suggestion[] = [];
    CATEGORIES.forEach((cat) => {
      const label = CATEGORY_LABELS[cat] || cat;
      if (fold(cat).includes(q) || fold(label).includes(q)) {
        topics.push({ key: `c-${cat}`, kind: 'category', label, detail: 'Category', path: `/${normalizeCategoryToSlug(cat)}` });
      }
    });
    [...LISTING_TYPES, ...CUISINES].forEach((sub) => {
      if (!isSubpageLinkable(sub)) return;
      if (fold(sub).includes(q)) {
        topics.push({ key: `s-${sub}`, kind: 'category', label: `${sub} restaurants`, detail: 'Halal restaurants', path: `/restaurants/${normalizeSubcategorySlug(sub)}` });
      }
    });

    const scored = listings
      .map((l) => {
        const name = fold(l.name);
        let score = -1;
        if (name.startsWith(q)) score = 0;
        else if (name.split(/\s+/).some((w) => w.startsWith(q))) score = 1;
        else if (name.includes(q)) score = 2;
        else if (fold(l.suburb || '').startsWith(q)) score = 3;
        return { l, score };
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => a.score - b.score || a.l.name.localeCompare(b.l.name))
      .slice(0, 5)
      .map(({ l }) => {
        const cat = firstCategory(l);
        const detail = [l.suburb, cat].filter(Boolean).join(' · ');
        return { key: `p-${l.id}`, kind: 'place' as const, label: l.name, detail, path: getListingUrl(l) };
      });

    return [...topics.slice(0, 3), ...scored];
  }, [query, listings, isSubpageLinkable]);

  const showList = open && suggestions.length > 0;

  const submitSearch = () => {
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    trackEvent('search', { search_term: q, search_location: 'home' });
    navigate(`/listings?search=${encodeURIComponent(q)}`);
  };

  const pick = (s: Suggestion) => {
    setOpen(false);
    trackEvent('search_suggestion_click', { search_term: query.trim(), suggestion_type: s.kind, suggestion_label: s.label });
    navigate(s.path);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (!suggestions.length) return;
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      if (!suggestions.length) return;
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showList && active >= 0 && suggestions[active]) pick(suggestions[active]);
    else submitSearch();
  };

  const isHero = variant === 'hero';
  const placesStart = suggestions.findIndex((s) => s.kind === 'place');

  return (
    <div ref={wrapperRef} className="relative w-full text-left">
      <form
        role="search"
        onSubmit={onSubmit}
        className={`relative w-full flex items-center bg-white rounded-2xl overflow-hidden focus-within:ring-2 focus-within:ring-[#e90b35] transition-all ${isHero ? 'shadow-2xl' : 'shadow-md border border-gray-100'}`}
      >
        <label htmlFor={`${listId}-input`} className="sr-only">Search halal places in Ottawa</label>
        <input
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-opt-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Search halal restaurants, mosques, or places in Ottawa..."
          className={`flex-1 min-w-0 pl-5 pr-2 bg-white border-none text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-0 outline-none ${isHero ? 'py-4 md:py-5 text-sm md:text-base' : 'py-4 text-sm'}`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => {
            ensureListings();
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className={HOME_SEARCH_BUTTON_CLASS} aria-label="Search">
          <Search className="w-5 h-5" aria-hidden="true" />
        </button>
      </form>

      {showList && (
        <ul
          id={`${listId}-list`}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-2xl border border-gray-100 py-2 z-30 max-h-[60vh] overflow-y-auto"
        >
          {suggestions.map((s, i) => (
            <React.Fragment key={s.key}>
              {i === 0 && s.kind === 'category' && (
                <li role="presentation" className="px-4 pt-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">Categories</li>
              )}
              {i === placesStart && (
                <li role="presentation" className="px-4 pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">Places</li>
              )}
              <li
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(s)}
                className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer ${i === active ? 'bg-red-50' : 'hover:bg-gray-50'}`}
              >
                {s.kind === 'place' ? (
                  <MapPin className="w-4 h-4 text-[#e90b35] shrink-0" aria-hidden="true" />
                ) : (
                  <Tag className="w-4 h-4 text-gray-400 shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-gray-900 truncate">{s.label}</span>
                  {s.detail && <span className="block text-xs text-gray-500 truncate">{s.detail}</span>}
                </span>
              </li>
            </React.Fragment>
          ))}
          <li role="presentation" className="border-t border-gray-100 mt-1 pt-1">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={submitSearch}
              className="w-full text-left px-4 py-2.5 text-sm font-semibold text-[#e90b35] hover:bg-red-50"
            >
              See all results for “{query.trim()}”
            </button>
          </li>
        </ul>
      )}
    </div>
  );
};
