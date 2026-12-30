import React, { useState, useEffect, useRef, useMemo, Suspense, lazy } from 'react';
import { Link, useParams, useLocation, useSearchParams } from 'react-router-dom';
import { MapPin, Star, Plus, Search, ChevronLeft, UtensilsCrossed, Globe, Compass, Info, ChevronDown, ChevronUp, Utensils, LocateFixed, List as ListIcon, Map as MapIcon, X as XIcon } from 'lucide-react';
import { hasRealCoordinates, distanceKm, formatDistance } from '../utils/distance';
import { trackEvent } from '../utils/analytics';

const ListingsMap = lazy(() => import('../components/ListingsMap'));
import { useAuth } from '../context/AuthContext';
import { Listing } from '../types';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORIES, DEMO_LISTINGS, LISTING_TYPES, CUISINES, MIN_INDEXABLE_RESTAURANT_SUBPAGE_LISTINGS } from '../constants';
import { getListingUrl, getAbsoluteUrl, getCanonicalUrl, deduplicateListingsByCanonicalUrl, formatAddressWithoutProvinceAndPostalCode, isListingClosedOrDeleted } from '../utils/url';
import { buildCategoryStructuredData } from '../utils/structuredData';
import { getOptimizedImageUrl } from '../utils/imageUtils';
import { SEO } from '../components/SEO';
import { NotFound } from './NotFound';
import { getApiUrl, isAppWrapper } from '../utils/platform';
import { getNeighborhoodFromAddress, RESTAURANT_AREAS, RESTAURANT_AREA_SLUGS } from '../utils/geo';
import { getCategoryPageMeta } from '../utils/categoryMeta';
import { getCategoryPageContent, getListingsLastUpdated, formatUpdatedLabel, BROWSE_DEFAULT_TEXTS } from '../utils/categoryPageContent';
import { useRestaurantSubpageFilter } from '../utils/useRestaurantSubpageCounts';
import { getCategoryDisplayName } from '../utils/categoryLabels';
import { track } from '../utils/siteTracking';
import {
  getSSREmbeddedForPath,
  getSSREmbeddedMatchingListings,
  saveSSREmbeddedData,
  SSREmbeddedEntry,
} from '../utils/ssrStateCache';

const ListingDetail = React.lazy(() => import('./ListingDetail').then(m => ({ default: m.ListingDetail })));

const LOCATION_BOUNDARIES: Record<string, {
  headline: string;
  description: string;
  north: string;
  south: string;
  east: string;
  west: string;
  neighborhoods: string[];
}> = {
  downtown: {
    headline: "Downtown & Central Core",
    description: "The historical and cultural heart of Ottawa, boasting a dense mix of landmarks, government hubs, and multi-cultural dining pockets.",
    north: "Ottawa River (facing Gatineau)",
    south: "Queensway (Highway 417), extending south to include Centretown and the Glebe corridor",
    east: "Rideau Canal & Rideau River (encompassing Lowertown & Sandy Hill)",
    west: "Bronson Avenue & Preston Street corridor (including Chinatown & Little Italy)",
    neighborhoods: ["ByWard Market", "Centretown", "Sandy Hill", "Chinatown", "Little Italy", "The Glebe", "Lowertown"]
  },
  kanata: {
    headline: "Kanata & West End",
    description: "Ottawa's high-tech suburb that seamlessly merges modern residential infrastructure, major commercial centers, and dynamic business hubs.",
    north: "Richardson Ridge & March Road (High-tech corridor / Morgan's Grant)",
    south: "Hope Side Road & Trail Road (bordering Richmond / Bridlewood)",
    east: "Eagleson Road & the Ottawa Greenbelt (bordering Bells Corners/Bayshore)",
    west: "Terry Fox Drive & Stittsville boundary",
    neighborhoods: ["Bridlewood", "Beaverbrook", "Katimavik-Hazeldean", "Morgan's Grant", "Glen Cairn", "Kanata Lakes"]
  },
  barrhaven: {
    headline: "Barrhaven & South End",
    description: "A rapidly growing, family-friendly master community in Ottawa's southwest, defined by peaceful parks and vibrant commercial plazas.",
    north: "Fallowfield Road & the Greenbelt (bordering Nepean)",
    south: "Barnsdale Road & the flowing Jock River (bordering Manotick)",
    east: "Scenic Rideau River shores",
    west: "Cedarview Road & Highway 416 corridor",
    neighborhoods: ["Chapman Mills", "Stonebridge", "Half Moon Bay", "Longfields", "Davidson Heights"]
  },
  orleans: {
    headline: "Orléans & East End",
    description: "A vibrant, bilingual community in East Ottawa overlooking the Ottawa River, rich in French heritage and home to beautiful nature parks.",
    north: "Sands of Petrie Island & Ottawa River shores",
    south: "Wall Road & rural Innes Road pathways (bordering Blackburn Hamlet)",
    east: "Trim Road & Cardinal Creek region (bordering Cumberland)",
    west: "Shefford Road, Blair Road & the scenic Greenbelt",
    neighborhoods: ["Avalon", "Fallingbrook", "Convent Glen", "Chateauneuf", "Queenswood Heights", "Chapel Hill"]
  }
};

const normalizeCompare = (val: string): string =>
  String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/&/g, '').replace(/\s+/g, ' ');

const normalizePathKey = (rawPath: string): string => {
  const clean = String(rawPath || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!clean || clean === '/') return '/';
  return clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;
};

const matchesCategoryFilter = (
  listing: Listing | any,
  formattedCategory: string,
  isLocationCategory: boolean
): boolean => {
  if (!listing || isListingClosedOrDeleted(listing)) return false;
  const listingCategories = Array.isArray(listing.category)
    ? listing.category
    : listing.category
    ? [listing.category]
    : [];

  if (isLocationCategory) {
    const computedNeighborhood = getNeighborhoodFromAddress(listing.address || '', listing.suburb || '');
    const matchesLocation =
      normalizeCompare((computedNeighborhood || '').replace(/-/g, ' ')) === normalizeCompare(formattedCategory.replace(/-/g, ' '));
    const isRestaurant = listingCategories.some((cat: any) => {
      const norm = normalizeCompare(String(cat));
      return norm === 'restaurants' || norm === 'bakery' || norm === 'cafe' || norm === 'dessert';
    });
    return matchesLocation && isRestaurant;
  }

  const targetNorm = normalizeCompare(formattedCategory);
  if (!targetNorm || targetNorm === 'listings' || targetNorm === 'all') return true;

  const listingTypes = Array.isArray(listing.types) ? listing.types : listing.types ? [listing.types] : [];
  const listingCuisines = Array.isArray(listing.cuisine) ? listing.cuisine : listing.cuisine ? [listing.cuisine] : [];

  const matchVal = (val: any) => {
    const norm = normalizeCompare(String(val));
    return (
      norm === targetNorm ||
      (targetNorm === 'cafes' && norm === 'cafe') ||
      (targetNorm === 'cafe' && norm === 'cafes') ||
      (targetNorm === 'afghani' && norm === 'afghan') ||
      (targetNorm === 'afghan' && norm === 'afghani') ||
      (targetNorm === 'sandwiches' && norm === 'sandwiches subs') ||
      (targetNorm === 'sandwiches subs' && norm === 'sandwiches') ||
      (targetNorm === 'smoothies' && norm === 'juice smoothies') ||
      (targetNorm === 'juice smoothies' && norm === 'smoothies')
    );
  };

  return (
    listingCategories.some(matchVal) ||
    listingTypes.some(matchVal) ||
    listingCuisines.some(matchVal)
  );
};

const parseListingTime = (val: any): number => {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val.toDate === 'function') return val.toDate().getTime();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  const d = new Date(val);
  return isNaN(d.getTime()) ? 0 : d.getTime();
};

const computeFilterCountsFromListings = (listings: any[]) => {
  const combined = [...listings, ...DEMO_LISTINGS].filter((l) => !isListingClosedOrDeleted(l));
  const nCounts: Record<string, number> = Object.fromEntries(RESTAURANT_AREA_SLUGS.map((slug) => [slug, 0]));
  const tCounts: Record<string, number> = {};
  for (const item of LISTING_TYPES) tCounts[item] = 0;
  const cCounts: Record<string, number> = {};
  for (const item of CUISINES) cCounts[item] = 0;

  for (const l of combined) {
    const cats = Array.isArray(l.category) ? l.category : l.category ? [l.category] : [];
    const isRestaurant = cats.some((cat: any) => String(cat).toLowerCase() === 'restaurants');
    if (isRestaurant) {
      const computedNeighborhood = getNeighborhoodFromAddress(l.address || '', l.suburb || '');
      if (computedNeighborhood && nCounts[computedNeighborhood] !== undefined) {
        nCounts[computedNeighborhood]++;
      }
    }

    const types = Array.isArray(l.types) ? l.types : l.types ? [l.types] : [];
    for (const item of LISTING_TYPES) {
      if (types.includes(item as any) || cats.includes(item as any)) {
        tCounts[item] = (tCounts[item] || 0) + 1;
      }
    }

    const cuisines = Array.isArray(l.cuisine) ? l.cuisine : l.cuisine ? [l.cuisine] : [];
    for (const item of CUISINES) {
      if (cuisines.includes(item as any) || cats.includes(item as any)) {
        cCounts[item] = (cCounts[item] || 0) + 1;
      }
    }
  }

  return {
    neighborhoods: nCounts,
    types: tCounts,
    cuisines: cCounts,
  };
};

const getCleanCategoriesAndTags = (listing: any) => {
  const findCanonical = (val: string, list: readonly any[]): string | undefined => {
    const lower = normalizeCompare(val);
    return list.find(item => normalizeCompare(String(item)) === lower);
  };

  const rawCategories = Array.isArray(listing.category) 
    ? listing.category 
    : (listing.category ? [listing.category] : []);
    
  const cleanCategories = Array.from(new Set(
    rawCategories
      .filter((cat: any) => typeof cat === 'string' && cat.trim() !== '')
      .map((cat: string) => findCanonical(cat, CATEGORIES))
      .filter(Boolean) as string[]
  ));
  
  const rawTypes = Array.isArray(listing.types) 
    ? listing.types 
    : (listing.types ? [listing.types] : []);
  const cleanTypes = Array.from(new Set(
    rawTypes
      .filter((t: any) => typeof t === 'string' && t.trim() !== '')
      .map((t: string) => findCanonical(t, LISTING_TYPES))
      .filter(Boolean) as string[]
  ));
  
  const rawCuisine = Array.isArray(listing.cuisine) 
    ? listing.cuisine 
    : (listing.cuisine ? [listing.cuisine] : []);
  const cleanCuisine = Array.from(new Set(
    rawCuisine
      .filter((c: any) => typeof c === 'string' && c.trim() !== '')
      .map((c: string) => findCanonical(c, CUISINES))
      .filter(Boolean) as string[]
  ));

  return {
    categories: cleanCategories.length > 0 ? cleanCategories : ['Organizations'],
    types: cleanTypes,
    cuisine: cleanCuisine
  };
};

export const CategoryListings: React.FC = () => {
  const { user } = useAuth();
  const { category: paramCategory } = useParams<{ category: string }>();
  const { pathname } = useLocation();
  
  // Get category from param or from the first part of the pathname
  const categorySlug = paramCategory || pathname.split('/')[1];
  
  // Normalize category slug by decurling and removing hyphens (e.g. middle-eastern -> middle eastern)
  const cleanCategorySlug = categorySlug 
    ? decodeURIComponent(categorySlug).replace(/-/g, ' ')
    : '';
  
  // Format category from slug (e.g., "restaurants" -> "Restaurants")
  const rawFormattedCategory = cleanCategorySlug 
    ? cleanCategorySlug.charAt(0).toUpperCase() + cleanCategorySlug.slice(1).toLowerCase()
    : '';
    
  const meta = getCategoryPageMeta(pathname);
  const isValidCategory = meta.isValid;
  const isUnderRestaurants = meta.isUnderRestaurants;
  const isLocationCategory = meta.isLocationCategory;
  const formattedCategory = meta.formattedCategory;
  const h1Text = meta.h1;
  const pageTitle = meta.title;
  const seoDescription = meta.description;

  const currentPathKey = normalizePathKey(meta.canonicalPath || pathname);

  const [initialBootstrap] = useState<{
    pathKey: string;
    listings: Listing[];
    introText: string;
    ssrMeta: SSREmbeddedEntry;
  } | null>(() => {
    if (
      typeof window !== 'undefined' &&
      ((window as any).__INITIAL_ROUTE_TYPE__ === 'category' || (window as any).__INITIAL_ROUTE_TYPE__ === 'location') &&
      Array.isArray((window as any).__INITIAL_DATA__?.listings)
    ) {
      const initData = (window as any).__INITIAL_DATA__;
      const initPathKey = initData.categoryPath ? normalizePathKey(initData.categoryPath) : currentPathKey;
      const entry: SSREmbeddedEntry = {
        listings: initData.listings,
        totalCount: typeof initData.totalCount === 'number' ? initData.totalCount : initData.listings.length,
        page: typeof initData.page === 'number' ? initData.page : 1,
        isPartial: Boolean(initData.isPartial),
        filterCounts: initData.filterCounts,
        introText: typeof initData.introText === 'string' ? initData.introText : '',
      };
      saveSSREmbeddedData(initPathKey, entry);
      delete (window as any).__INITIAL_DATA__;
      delete (window as any).__INITIAL_ROUTE_TYPE__;
      if (initPathKey === currentPathKey) {
        return {
          pathKey: initPathKey,
          listings: entry.listings,
          introText: entry.introText || '',
          ssrMeta: entry,
        };
      }
    }
    const existingSSR = getSSREmbeddedForPath(currentPathKey);
    if (existingSSR) {
      return {
        pathKey: currentPathKey,
        listings: existingSSR.listings,
        introText: existingSSR.introText || '',
        ssrMeta: existingSSR,
      };
    }
    return null;
  });

  const initialSSRPathRef = useRef<string | null>(initialBootstrap ? initialBootstrap.pathKey : null);

  const [introText, setIntroText] = useState<string>(() => initialBootstrap?.introText || '');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [loadedPathKey, setLoadedPathKey] = useState<string>(() => initialBootstrap?.pathKey || '');
  const [ssrMeta, setSsrMeta] = useState<SSREmbeddedEntry | null>(() => initialBootstrap?.ssrMeta || null);
  const [apiFilterCounts, setApiFilterCounts] = useState<SSREmbeddedEntry['filterCounts'] | null>(
    () => initialBootstrap?.ssrMeta?.filterCounts || null
  );
  const [rawListings, setRawListings] = useState<Listing[]>(() => initialBootstrap?.listings || []);
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(() =>
    initialBootstrap ? 'success' : 'loading'
  );
  const [retryToken, setRetryToken] = useState(0);

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [showBoundaryDetails, setShowBoundaryDetails] = useState(true);
  const [currentPage, setCurrentPage] = useState(() => {
    const page = searchParams.get('page');
    return page ? parseInt(page, 10) : 1;
  });
  const itemsPerPage = 18;
  const [forceFull, setForceFull] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [extraPages, setExtraPages] = useState(0);

  useEffect(() => {
    const page = searchParams.get('page');
    setCurrentPage(page ? parseInt(page, 10) : 1);
    setExtraPages(0);
  }, [searchParams]);

  useEffect(() => {
    setExtraPages(0);
    setForceFull(false);
  }, [pathname]);

  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    if (newPage > 1) {
      newParams.set('page', newPage.toString());
    } else {
      newParams.delete('page');
    }
    setSearchParams(newParams);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setExtraPages(0);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('page');
    setSearchParams(newParams);
  };

  useEffect(() => {
    if (!isValidCategory) return;

    let active = true;
    const isInitialSSRMatch = initialSSRPathRef.current === currentPathKey;
    if (isInitialSSRMatch) {
      initialSSRPathRef.current = null;
    }

    const cachedSSR = getSSREmbeddedForPath(currentPathKey);
    const canHydrateDirectlyFromSSR = Boolean(
      cachedSSR &&
        cachedSSR.listings.length > 0 &&
        !user &&
        !searchQuery.trim() &&
        retryToken === 0 &&
        (!cachedSSR.isPartial || (!forceFull && currentPage === (cachedSSR.page || 1)))
    );

    if (canHydrateDirectlyFromSSR && cachedSSR) {
      setRawListings(cachedSSR.listings);
      setLoadedPathKey(currentPathKey);
      setSsrMeta(cachedSSR);
      if (cachedSSR.filterCounts) {
        setApiFilterCounts(cachedSSR.filterCounts);
      }
      if (cachedSSR.introText) {
        setIntroText(cachedSSR.introText);
      }
      setFetchStatus('success');
      return () => {
        active = false;
      };
    }

    fetch(getApiUrl('/api/category-intros'))
      .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
      .then((d) => {
        if (!active || !d?.intros) return;
        const nextIntro = typeof d.intros[meta.canonicalPath] === 'string' ? d.intros[meta.canonicalPath] : '';
        setIntroText(nextIntro);
      })
      .catch(() => {});

    const activeControllers: AbortController[] = [];

    const filterAndSortListings = (items: Listing[]): Listing[] => {
      const filtered = items.filter((l) => {
        if (!matchesCategoryFilter(l, formattedCategory, isLocationCategory)) return false;
        if (user?.role === 'admin') return true;
        return l.isApproved !== false || (user && l.submittedBy === user.uid);
      });
      filtered.sort((a, b) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));
      return filtered;
    };

    const fetchApiCategoryWithTimeout = async (): Promise<{
      listings: Listing[];
      filterCounts?: SSREmbeddedEntry['filterCounts'];
    }> => {
      const controller = new AbortController();
      activeControllers.push(controller);
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(
          getApiUrl(`/api/listings?category=${encodeURIComponent(formattedCategory)}`),
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          throw new Error(`Expected JSON response, got ${contentType || 'unknown'}`);
        }
        const data = await res.json();
        if (!data || !Array.isArray(data.listings)) {
          throw new Error('Malformed JSON payload from /api/listings');
        }
        return {
          listings: filterAndSortListings(data.listings as Listing[]),
          filterCounts: data.filterCounts || undefined,
        };
      } finally {
        clearTimeout(timer);
      }
    };

    const fetchDirectFirestore = async (): Promise<{
      listings: Listing[];
      filterCounts?: SSREmbeddedEntry['filterCounts'];
    }> => {
      const [{ collection, query, where, getDocs }, { db }] = await Promise.all([
        import('firebase/firestore'),
        import('../firebase'),
      ]);
      const snap = await Promise.race([
        getDocs(query(collection(db, 'listings'), where('isApproved', '==', true))),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 8000)),
      ]);
      const allDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Listing));
      return {
        listings: filterAndSortListings(allDocs),
        filterCounts: computeFilterCountsFromListings(allDocs),
      };
    };

    const collectEmbeddedFallback = (): {
      listings: Listing[];
      ssrEntry: SSREmbeddedEntry | null;
    } => {
      if (cachedSSR && cachedSSR.listings.length > 0) {
        return {
          listings: filterAndSortListings(cachedSSR.listings),
          ssrEntry: cachedSSR,
        };
      }
      if (loadedPathKey === currentPathKey && rawListings.length > 0) {
        return {
          listings: filterAndSortListings(rawListings),
          ssrEntry: ssrMeta,
        };
      }
      const poolMatches = filterAndSortListings(
        getSSREmbeddedMatchingListings((l) => matchesCategoryFilter(l, formattedCategory, isLocationCategory))
      );
      return {
        listings: poolMatches,
        ssrEntry: null,
      };
    };

    const loadListings = async () => {
      const preservedSSR =
        loadedPathKey === currentPathKey && rawListings.length > 0
          ? rawListings
          : cachedSSR?.listings || [];
      if (preservedSSR.length > 0) {
        setRawListings(preservedSSR);
        setLoadedPathKey(currentPathKey);
        if (cachedSSR) setSsrMeta(cachedSSR);
      } else {
        setSsrMeta(null);
        setApiFilterCounts(null);
        setFetchStatus('loading');
      }

      // Primary: /api/listings?category=...
      try {
        const result = await fetchApiCategoryWithTimeout();
        if (!active) return;
        setRawListings(result.listings);
        setLoadedPathKey(currentPathKey);
        setSsrMeta(null);
        if (result.filterCounts) {
          setApiFilterCounts(result.filterCounts);
        }
        setFetchStatus('success');
        return;
      } catch (primaryErr) {
        if (!active) return;
        console.error('Error fetching category listings from /api/listings:', primaryErr);
      }

      // Fallback (1): Embedded SSR / initial state
      const embeddedFallback = collectEmbeddedFallback();
      if (embeddedFallback.listings.length > 0) {
        setRawListings(embeddedFallback.listings);
        setLoadedPathKey(currentPathKey);
        if (embeddedFallback.ssrEntry) {
          setSsrMeta(embeddedFallback.ssrEntry);
          if (embeddedFallback.ssrEntry.filterCounts) {
            setApiFilterCounts(embeddedFallback.ssrEntry.filterCounts);
          }
        }
      }

      // Fallback (2): Direct Firestore read
      try {
        const fsResult = await fetchDirectFirestore();
        if (!active) return;
        setRawListings(fsResult.listings);
        setLoadedPathKey(currentPathKey);
        setSsrMeta(null);
        if (fsResult.filterCounts) {
          setApiFilterCounts(fsResult.filterCounts);
        }
        setFetchStatus('success');
        return;
      } catch (fsErr) {
        if (!active) return;
        console.warn('Direct Firestore category fallback failed, retrying API once:', fsErr);
      }

      // Fallback (3): Retry /api/listings once
      try {
        const retryResult = await fetchApiCategoryWithTimeout();
        if (!active) return;
        setRawListings(retryResult.listings);
        setLoadedPathKey(currentPathKey);
        setSsrMeta(null);
        if (retryResult.filterCounts) {
          setApiFilterCounts(retryResult.filterCounts);
        }
        setFetchStatus('success');
        return;
      } catch (retryErr) {
        if (!active) return;
        console.error('Retry /api/listings failed for category:', retryErr);
      }

      // Preserve any SSR/embedded cards instead of blanking them with empty state
      if (embeddedFallback.listings.length > 0) {
        setRawListings(embeddedFallback.listings);
        setLoadedPathKey(currentPathKey);
        setFetchStatus('error');
        return;
      }

      if (loadedPathKey === currentPathKey && rawListings.length > 0) {
        setFetchStatus('error');
        return;
      }

      setRawListings([]);
      setLoadedPathKey(currentPathKey);
      setSsrMeta(null);
      setFetchStatus('error');
    };

    loadListings();

    return () => {
      active = false;
      activeControllers.forEach((c) => {
        try { c.abort(); } catch {}
      });
    };
  }, [formattedCategory, currentPathKey, meta.canonicalPath, user, isValidCategory, isLocationCategory, currentPage, searchQuery, retryToken, forceFull]);

  const activeRawListings = loadedPathKey === currentPathKey ? rawListings : [];

  const filteredListings = React.useMemo(() => {
    // Merge with demo data and deduplicate by canonical URL
    const allListings = deduplicateListingsByCanonicalUrl([
      ...activeRawListings,
      ...DEMO_LISTINGS.filter((l) => matchesCategoryFilter(l, formattedCategory, isLocationCategory)),
    ].filter((l) => !isListingClosedOrDeleted(l)));

    // Sort allListings: Recent added ones first
    allListings.sort((a, b) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));

    let filtered = allListings;

    if (searchQuery) {
      filtered = filtered.filter((l) =>
        l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (userLocation) {
      const withDistance = filtered.map((l) => ({
        ...l,
        distance: hasRealCoordinates(l) ? distanceKm(userLocation, { lat: Number(l.lat), lng: Number(l.lng) }) : undefined,
      }));
      withDistance.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
      return withDistance;
    }
    return filtered;
  }, [activeRawListings, searchQuery, formattedCategory, isLocationCategory, userLocation]);

  const filterCounts = useMemo(() => {
    if (apiFilterCounts) return apiFilterCounts;
    if (ssrMeta?.filterCounts) return ssrMeta.filterCounts;
    return computeFilterCountsFromListings(activeRawListings);
  }, [apiFilterCounts, ssrMeta, activeRawListings]);

  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [isApp, setIsApp] = useState(false);

  useEffect(() => {
    setIsApp(isAppWrapper());
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const shouldUseInfiniteScroll = isMobile && isApp;

  const loadMoreMode = isMobile && !isApp;
  const isShowingSSRSlice = Boolean(
    !forceFull &&
    !userLocation &&
    ssrMeta?.isPartial &&
    loadedPathKey === currentPathKey &&
    !searchQuery.trim() &&
    currentPage === ssrMeta.page
  );
  const totalCategoryCount = isShowingSSRSlice ? ssrMeta!.totalCount : filteredListings.length;

  // Admin analytics: on-page search terms with their result count (debounced)
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return;
    const t = window.setTimeout(() => track('search', { q, n: filteredListings.length }), 1500);
    return () => window.clearTimeout(t);
  }, [searchQuery, filteredListings.length]);
  const totalPages = Math.max(1, Math.ceil(totalCategoryCount / itemsPerPage));
  const currentListings = isShowingSSRSlice
    ? filteredListings.slice(0, itemsPerPage)
    : filteredListings.slice(
        shouldUseInfiniteScroll ? 0 : (currentPage - 1) * itemsPerPage,
        (currentPage + (loadMoreMode ? extraPages : 0)) * itemsPerPage
      );
  const shownEnd = (currentPage + (loadMoreMode ? extraPages : 0)) * itemsPerPage;
  const remainingCount = Math.max(0, totalCategoryCount - shownEnd);

  const handleShowMore = () => {
    setForceFull(true);
    setExtraPages((n) => n + 1);
    trackEvent('show_more_listings', { page_path: pathname });
  };

  const handleNearMe = () => {
    if (userLocation) {
      setUserLocation(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      import('sonner').then(({ toast }) => toast.error('Your browser cannot share your location.'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setForceFull(true);
        setExtraPages(0);
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        trackEvent('near_me', { page_path: pathname });
      },
      () => {
        setLocating(false);
        import('sonner').then(({ toast }) => toast.error('Location not available. Check your browser permission and try again.'));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const handleViewMode = (mode: 'list' | 'map') => {
    setViewMode(mode);
    if (mode === 'map') {
      setForceFull(true);
      trackEvent('map_view', { page_path: pathname });
    }
  };

  const observerTarget = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shouldUseInfiniteScroll) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && currentPage < totalPages) {
          setCurrentPage(prev => Math.min(prev + 1, totalPages));
        }
      },
      { threshold: 0.1 }
    );
    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }
    return () => observer.disconnect();
  }, [shouldUseInfiniteScroll, currentPage, totalPages]);

  if (!isValidCategory) {
    return <ListingDetail overrideSlug={categorySlug} />;
  }

  const listings = filteredListings;

  const locationGuides: Record<string, { guide: string; highlights: string[]; faqs: { q: string; a: string }[] }> = {
    orleans: {
      guide: "Orleans and East Ottawa offer a thriving halal dining scene along St. Joseph Blvd, Innes Road, and Tenth Line. From authentic Lebanese shawarma rotisseries and charcoal grills to Middle Eastern bakeries, gourmet smash burgers, and family-friendly bistros, Muslims across East Ottawa have access to top-quality verified halal choices.",
      highlights: ["Renowned charcoal grilled kebabs & shawarma along St. Joseph Blvd", "Family-friendly dining centers along Innes Rd & Tenth Line", "Fresh halal bakeries, manakeesh, and sweet shops"],
      faqs: [
        {
          q: `Are the restaurants in Orleans verified halal?`,
          a: `Yes! Listings on Halal Ottawa specify whether an establishment is 100% halal certified, Muslim-owned, or serves verified halal meat options with transparent preparation.`
        },
        {
          q: `What cuisines are most popular in Orleans?`,
          a: `Middle Eastern, Lebanese shawarma, pizza, flame-grilled chicken, and burgers are the most widely available cuisines in the Orleans and Cumberland area.`
        },
        {
          q: `How can I submit a new halal restaurant in Orleans?`,
          a: `You can submit a listing anytime using the 'Add Place' button in the header. Our team verifies the halal certification before publishing.`
        }
      ]
    },
    kanata: {
      guide: "Kanata and West Ottawa feature a rapidly growing selection of verified halal restaurants centered along March Road, Hazeldean Road, Terry Fox Drive, and the Kanata Centrum district. Whether you're working in the tech park or living in Stittsville/Bridlewood, you can find authentic Indian curries, Afghan kebabs, halal fried chicken, and artisanal burgers.",
      highlights: ["Quick-service lunch spots along March Road tech corridor", "Family restaurants and cafes in Kanata Centrum & Hazeldean", "Diverse flavors from South Asian biryanis to gourmet burgers"],
      faqs: [
        {
          q: `Where can I find halal food near the Kanata North tech park?`,
          a: `March Road and Campeau Drive offer multiple halal lunch options, including shawarma, bowls, Pakistani dishes, and specialty burgers.`
        },
        {
          q: `Are there family-friendly halal dining spots in Kanata?`,
          a: `Yes, Hazeldean Road and Kanata Centrum host several spacious, family-friendly halal restaurants with dine-in seating.`
        },
        {
          q: `Are vegetarian and vegan options available at halal spots in Kanata?`,
          a: `Most halal Mediterranean and South Asian spots in Kanata offer extensive vegetarian, vegan, and gluten-sensitive choices.`
        }
      ]
    },
    barrhaven: {
      guide: "Barrhaven and South Ottawa have become one of the premier hubs for halal food in the National Capital Region. Centered around Strandherd Drive, Marketplace Avenue, and Chapman Mills, you will find an extensive variety of halal smash burgers, shawarma platters, Afghan grills, Pakistani curries, and halal pizza parlours.",
      highlights: ["Concentrated dining hubs along Strandherd Drive & Marketplace Ave", "Popular late-night halal takeout and dessert spots", "Authentic Afghan, Pakistani, and Mediterranean specialities"],
      faqs: [
        {
          q: `What are the best areas for halal dining in Barrhaven?`,
          a: `Strandherd Drive and Marketplace Avenue contain the highest concentration of halal restaurants, grills, and cafes in South Ottawa.`
        },
        {
          q: `Is halal takeout and delivery readily available in Barrhaven?`,
          a: `Yes, almost all halal restaurants in Barrhaven offer convenient online ordering, takeout counters, and delivery across South Ottawa.`
        },
        {
          q: `Can I find halal desserts and bakeries in Barrhaven?`,
          a: `Yes, Barrhaven is home to specialty dessert shops, knafeh spots, and bubble tea cafes that cater to the local Muslim community.`
        }
      ]
    },
    downtown: {
      guide: "Downtown Ottawa, Centretown, ByWard Market, and Sandy Hill offer Ottawa's most dynamic and walkable halal dining landscape. From iconic late-night shawarma landmarks and Turkish kebabs to Somali sambusas, upscale South Asian dining, and artisanal halal pizzerias, Central Ottawa delivers incredible variety for students, professionals, and tourists alike.",
      highlights: ["Legendary ByWard Market & Rideau Street late-night eateries", "Centretown & Elgin Street trendy cafes, brunch, and grills", "Walkable dining near the University of Ottawa and Parliament Hill"],
      faqs: [
        {
          q: `Are there late-night halal food options in Downtown Ottawa?`,
          a: `Yes! Rideau Street and ByWard Market feature numerous halal shawarma, burger, and poutine spots open until the early morning hours.`
        },
        {
          q: `Where can students near uOttawa find budget-friendly halal meals?`,
          a: `Rideau Street, King Edward Ave, and Somerset Street offer numerous budget-friendly halal wraps, rice platters, and noodles.`
        },
        {
          q: `Are there fine dining or upscale halal restaurants in Centretown?`,
          a: `Yes, Elgin Street and ByWard Market have upscale Turkish, Indian, and Mediterranean restaurants suitable for business dinners and celebrations.`
        }
      ]
    }
  };

  const currentLocationKey = isLocationCategory ? formattedCategory.toLowerCase() : null;
  const currentGuide = currentLocationKey ? locationGuides[currentLocationKey] : null;

  // Paginated pages (?page=N, N >= 2, no other params) are indexable with a self-referencing canonical.
  // Uses the URL (not infinite-scroll state) so the canonical never changes while scrolling.
  const urlPageParam = searchParams.get('page');
  const urlPageNumber = urlPageParam && /^\d+$/.test(urlPageParam) ? parseInt(urlPageParam, 10) : 1;
  const nonPageQueryKeys = Array.from(searchParams.keys()).filter((k) => k.toLowerCase() !== 'page');
  const isIndexablePaginatedPage =
    urlPageNumber >= 2 &&
    searchParams.getAll('page').length === 1 &&
    nonPageQueryKeys.length === 0 &&
    !searchQuery.trim() &&
    (fetchStatus !== 'success' || urlPageNumber <= totalPages);
  const baseCanonicalCategoryPageUrl = getCanonicalUrl(meta.canonicalPath || pathname);
  const seoPageTitle = isIndexablePaginatedPage
    ? (pageTitle.endsWith(' | Halal Ottawa')
        ? `${pageTitle.slice(0, -' | Halal Ottawa'.length)} – Page ${urlPageNumber} | Halal Ottawa`
        : `${pageTitle} – Page ${urlPageNumber}`)
    : pageTitle;
  const seoPageDescription = isIndexablePaginatedPage
    ? `Page ${urlPageNumber} of ${totalPages}. ${seoDescription}`
    : seoDescription;
  const hasFilterOrSessionQuery =
    Boolean(searchQuery.trim()) ||
    (!isIndexablePaginatedPage && urlPageNumber > 1) ||
    nonPageQueryKeys.some((k) =>
      ['search', 'q', 'category', 'suburb', 'location', 'cuisine', 'type', 'sort', 'filter', 'return_url'].includes(k.toLowerCase())
    ) ||
    (urlPageParam !== null && !/^\d+$/.test(urlPageParam));
  const isRestaurantSubpagePath = /^\/restaurants\/[^/]+$/.test(meta.canonicalPath || '');
  const isThinCategoryPage = totalCategoryCount < (isRestaurantSubpagePath ? MIN_INDEXABLE_RESTAURANT_SUBPAGE_LISTINGS : 3);
  const shouldNoindexCategoryPage = (fetchStatus === 'success' && isThinCategoryPage) || hasFilterOrSessionQuery;
  const isRestaurantSub = isUnderRestaurants && meta.canonicalPath !== '/restaurants';

  // Redesigned layout (lead, "Best ..." heading, guide below listings, FAQ) for categories with content.
  const pageContent = getCategoryPageContent(meta.canonicalPath || pathname);
  const CardHeading = (pageContent ? 'h3' : 'h2') as 'h2' | 'h3';
  const isSubpageLinkable = useRestaurantSubpageFilter();
  const lastUpdatedDate = getListingsLastUpdated(currentListings);
  const updatedLabel = formatUpdatedLabel(lastUpdatedDate);

  const structuredDataList = !shouldNoindexCategoryPage && !isIndexablePaginatedPage ? buildCategoryStructuredData({
    urlPath: meta.canonicalPath || pathname,
    title: pageTitle,
    description: seoDescription,
    categoryLabel: formattedCategory,
    isRestaurantSubcategory: isRestaurantSub,
    listings: currentListings,
    faqs: pageContent?.faqs,
    dateModified: lastUpdatedDate?.toISOString(),
  }) : undefined;

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 animate-in fade-in duration-500 max-w-7xl xl:max-w-[1400px] mx-auto">
      <SEO 
        title={seoPageTitle} 
        description={seoPageDescription} 
        canonicalUrl={baseCanonicalCategoryPageUrl}
        canonicalPage={isIndexablePaginatedPage ? urlPageNumber : undefined}
        disableSuffix={true}
        noindex={shouldNoindexCategoryPage}
        robots={shouldNoindexCategoryPage ? 'noindex, follow' : 'index, follow'}
        structuredData={structuredDataList}
      />

      {/* Breadcrumb Bar */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
        <Link to="/" className="hover:text-[#e90b35] transition-colors">Home</Link>
        {isRestaurantSub && (
          <>
            <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-gray-400" />
            <Link to="/restaurants" className="hover:text-[#e90b35] transition-colors">Halal Restaurants</Link>
          </>
        )}
        <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-gray-400" />
        <span className="font-semibold text-gray-900" aria-current="page">{getCategoryDisplayName(formattedCategory)}</span>
      </nav>

      <div className="flex justify-between items-center">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
          {formattedCategory.toLowerCase() === 'downtown' ? (
            <>
              <span className="hidden md:inline">Halal Restaurants in Downtown Ottawa</span>
              <span className="md:hidden">Halal Restaurants in Downtown</span>
            </>
          ) : (
            h1Text
          )}
        </h1>
        <Link 
          to="/listings/add" 
          className="bg-[#e90b35] text-white p-2 md:p-3 rounded-full shadow-lg active:scale-95 transition-all text-sm font-bold flex items-center justify-center hover:bg-[#d00a2f]"
          title="Add New Listing"
        >
          <Plus className="w-6 h-6 md:w-5 md:h-5" />
        </Link>
      </div>

      {pageContent && (
        <p className="-mt-3 md:-mt-5 text-gray-500">
          {pageContent.lead}
        </p>
      )}
      {pageContent && updatedLabel && (
        <p className="-mt-4 md:-mt-6 text-xs text-gray-400">{updatedLabel}</p>
      )}

      {/* Search (sticky) */}
        <div className="sticky top-20 z-30 -mx-4 px-4 py-2 bg-gray-50/95 backdrop-blur-md md:mx-0 md:px-0 md:rounded-2xl">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
            <input
              type="text"
              placeholder={
                isLocationCategory
                  ? `Search halal restaurants in ${formattedCategory}...`
                  : formattedCategory === 'Restaurants'
                  ? 'Search halal restaurants, cafes, or cuisines in Ottawa...'
                  : formattedCategory === 'Mosques'
                  ? 'Search mosques or musallahs in Ottawa...'
                  : formattedCategory === 'Grocery'
                  ? 'Search halal grocery stores and markets...'
                  : formattedCategory === 'Clothing'
                  ? 'Search Islamic clothing stores and boutiques...'
                  : formattedCategory === 'Schools'
                  ? 'Search Islamic schools and learning centers...'
                  : formattedCategory === 'Butchers'
                  ? 'Search halal butcher shops and meat stores...'
                  : formattedCategory === 'Organizations'
                  ? 'Search Muslim community organizations in Ottawa...'
                  : `Search halal ${formattedCategory.toLowerCase()} in Ottawa...`
              }
              aria-label="Search this page"
              className="w-full pl-11 pr-4 h-11 bg-white border border-gray-200 rounded-xl shadow-sm outline-none focus:ring-2 focus:ring-[#e90b35] text-sm"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
            </div>
            <button
              type="button"
              onClick={handleNearMe}
              aria-pressed={!!userLocation}
              disabled={locating}
              className={`shrink-0 inline-flex items-center gap-1.5 h-11 px-3 md:px-4 rounded-xl text-sm font-bold border transition-colors ${
                userLocation ? 'bg-[#e90b35] border-[#e90b35] text-white' : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-50'
              } ${locating ? 'opacity-60' : ''}`}
            >
              {userLocation ? <XIcon className="w-4 h-4" aria-hidden="true" /> : <LocateFixed className="w-4 h-4" aria-hidden="true" />}
              <span className="sr-only sm:not-sr-only">{locating ? 'Locating…' : 'Near me'}</span>
            </button>
            <div className="shrink-0 flex bg-white border border-gray-200 rounded-xl overflow-hidden" role="group" aria-label="View">
              <button
                type="button"
                onClick={() => handleViewMode('list')}
                data-track="filter"
                data-track-value="list_view"
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                className={`h-11 px-3 inline-flex items-center gap-1.5 text-sm font-bold ${viewMode === 'list' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
              >
                <ListIcon className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewMode('map')}
                aria-pressed={viewMode === 'map'}
                aria-label="Map view"
                className={`h-11 px-3 inline-flex items-center gap-1.5 text-sm font-bold ${viewMode === 'map' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
              >
                <MapIcon className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Map</span>
              </button>
            </div>
          </div>
          {userLocation && (
            <p className="mt-1.5 text-xs text-gray-600">Sorted by distance from you. Your location stays in your browser.</p>
          )}
        </div>

      {/* Main Category Tabs */}
      <div className="space-y-4">

        {/* Categories Bar */}
        <div className="flex md:flex-wrap gap-2 overflow-x-auto pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
          <Link
            to="/"
            className="px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all bg-white text-gray-500 border border-gray-100 hover:bg-gray-50"
          >
            All
          </Link>
          {CATEGORIES.map((cat) => {
            const isCatActive = formattedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <Link
                key={cat}
                to={`/${cat.toLowerCase()}`}
                className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                  isCatActive ? 'bg-[#e90b35] text-white' : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'
                }`}
              >
                <CategoryIcon category={cat as any} className="w-4 h-4" />
                {cat}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Editable Intro Text (shown above listings when populated in Admin) */}
      {!pageContent && introText && introText.trim().length > 0 && urlPageNumber === 1 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 md:p-6 shadow-sm space-y-3 text-sm md:text-base text-gray-700 leading-relaxed whitespace-pre-line">
          {introText.trim()}
        </div>
      )}

      {pageContent && (
        <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{pageContent.listHeading}</h2>
      )}

      {viewMode === 'map' && (
        <Suspense fallback={<div className="h-[60vh] min-h-[360px] rounded-3xl bg-gray-100 animate-pulse" />}>
          <ListingsMap listings={filteredListings} userLocation={userLocation} />
        </Suspense>
      )}

      {/* Listings Grid */}
      <div className={`grid md:grid-cols-2 lg:grid-cols-2 gap-4 md:gap-6 ${viewMode === 'map' ? 'hidden' : ''}`}>
        {currentListings.length > 0 ? (
          currentListings.map((listing, idx) => (
            <Link
              key={listing.id}
              to={getListingUrl(listing)}
              className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-md border border-gray-50 flex flex-col sm:flex-row transition-all group"
            >
              <div className="relative h-48 sm:w-48 sm:h-auto shrink-0">
                {listing.photos?.[0] ? (
                  <img 
                    src={getOptimizedImageUrl(listing.photos[0], 400, 192)} 
                    alt={listing.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    referrerPolicy="no-referrer" 
                    loading={idx < 4 ? "eager" : "lazy"}
                    fetchPriority={idx < 4 ? "high" : "auto"}
                    width="400"
                    height="192"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                    <span className="text-gray-400 text-xs font-medium">No Image</span>
                  </div>
                )}
                <div className="absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wider text-[#e90b35] bg-red-50 border border-red-100 px-2 py-1 rounded-md shadow-md backdrop-blur-md bg-opacity-95">
                  {getCleanCategoriesAndTags(listing).categories[0] || 'Listing'}
                </div>
                {listing.isFeatured && (
                  <div className="absolute top-3 left-3 bg-[#e90b35] text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-widest">Featured</div>
                )}
                {!listing.isApproved && (
                  <div className="absolute top-10 right-3 bg-yellow-500 text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-widest">Pending</div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <CardHeading className="font-bold text-lg leading-tight">{listing.name}</CardHeading>
                    {Number(listing.reviewCount) > 0 && Number(listing.averageRating) > 0 && (
                      <div className="flex items-center gap-1 text-xs font-bold bg-yellow-50 text-yellow-700 px-2 py-1 rounded-lg">
                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" aria-hidden="true" />
                        {Number(listing.averageRating).toFixed(1)}
                      </div>
                    )}
                  </div>
                  <div className="text-gray-500 text-sm mt-1 flex items-center justify-between flex-wrap gap-2">
                    <span className="flex items-center gap-3">
                      <MapPin className="w-4 h-4 text-[#e90b35]" />
                      {formatAddressWithoutProvinceAndPostalCode(listing.address)}
                    </span>
                    {typeof listing.distance === 'number' && (
                      <span className="text-xs font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md">{formatDistance(listing.distance)}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {(() => {
                      const { categories, types, cuisine } = getCleanCategoriesAndTags(listing);
                      let tags = [...categories.slice(1)];
                      
                      if (categories.includes('Restaurants')) {
                        tags = [...tags, ...types, ...cuisine];
                      }
                      const cleanTags = Array.from(new Set(tags)).filter(Boolean);
                      
                      return cleanTags.slice(0, 2).map((tag: string, idx: number) => (
                        <span key={`tag-${idx}`} className="bg-red-50 text-[#e90b35] border border-red-100 px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wide uppercase">
                          {tag}
                        </span>
                      ));
                    })()}
                  </div>
                </div>
                <div className="mt-4 flex justify-between items-center">
                  {Number(listing.reviewCount) > 0 && Number(listing.averageRating) > 0 && (
                    <span className="text-xs text-gray-400">{listing.reviewCount} {Number(listing.reviewCount) === 1 ? 'review' : 'reviews'}</span>
                  )}
                </div>
              </div>
            </Link>
          ))
        ) : fetchStatus === 'loading' ? (
          Array.from({ length: 6 }).map((_, idx) => (
            <div key={`skeleton-${idx}`} className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-50 flex flex-col sm:flex-row animate-pulse">
              <div className="h-48 sm:w-48 bg-gray-200 shrink-0" />
              <div className="p-4 flex-1 space-y-3">
                <div className="h-5 bg-gray-200 rounded w-2/3" />
                <div className="h-4 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))
        ) : fetchStatus === 'error' ? (
          <div className="col-span-full text-center py-12 px-4 bg-gray-50 rounded-2xl border border-dashed border-gray-200 space-y-4">
            <p className="text-gray-900 font-semibold">Couldn't load listings — Retry</p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setRetryToken((t) => t + 1)}
                className="inline-block bg-[#e90b35] text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-sm hover:bg-[#d00a2f] transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <div className="col-span-full text-center py-12 px-4 bg-gray-50 rounded-2xl border border-dashed border-gray-200 space-y-4">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-gray-900 font-semibold">No verified {formattedCategory.toLowerCase()} listings found right now.</p>
            <p className="text-gray-500 text-sm max-w-md mx-auto">Explore all verified halal restaurants and community places across Ottawa, or submit a business to our directory.</p>
            <div className="pt-2">
              <Link to="/restaurants" className="inline-block bg-[#e90b35] text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-sm hover:bg-[#d00a2f] transition-colors">
                Browse All Halal Restaurants
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Infinite Scroll target for mobile */}
      {shouldUseInfiniteScroll && currentPage < totalPages && (
        <div ref={observerTarget} className="h-10 w-full flex justify-center items-center py-4">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-[#e90b35] rounded-full animate-spin"></div>
        </div>
      )}

      {/* Mobile: load more in place (page links below stay in the HTML for crawlers) */}
      {loadMoreMode && viewMode === 'list' && remainingCount > 0 && (
        <div className="flex flex-col items-center gap-2 pt-6">
          <button
            type="button"
            onClick={handleShowMore}
            className="w-full max-w-sm min-h-[48px] rounded-xl bg-white border border-gray-200 font-bold text-sm text-gray-900 hover:bg-gray-50"
          >
            Show {Math.min(itemsPerPage, remainingCount)} more
          </button>
          <span className="text-xs text-gray-500">Showing {Math.min(shownEnd, totalCategoryCount)} of {totalCategoryCount}</span>
        </div>
      )}

      {/* Pagination (real links so crawlers can follow every page) */}
      {totalPages > 1 && !shouldUseInfiniteScroll && (
        <nav aria-label="Pagination" className={`${loadMoreMode || viewMode === 'map' ? (viewMode === 'map' ? 'hidden' : 'hidden md:flex') : 'flex'} justify-center items-center gap-1.5 md:gap-2 pt-8 pb-12`}>
          {currentPage > 1 ? (
            <Link
              to={currentPage - 1 > 1 ? `${pathname}?page=${currentPage - 1}` : pathname}
              rel="prev"
              aria-label="Previous page"
              className="p-2 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </Link>
          ) : (
            <span aria-hidden="true" className="p-2 border border-gray-100 rounded-xl opacity-30 cursor-not-allowed">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </span>
          )}

          <div className="flex items-center gap-1.5 md:gap-2">
            {[...Array(totalPages)].map((_, i) => (
              <Link
                key={i}
                to={i + 1 > 1 ? `${pathname}?page=${i + 1}` : pathname}
                aria-current={currentPage === i + 1 ? 'page' : undefined}
                className={`w-9 h-9 md:w-10 md:h-10 rounded-xl font-bold text-xs md:text-sm transition-all flex items-center justify-center ${
                  currentPage === i + 1 
                    ? 'bg-[#e90b35] text-white' 
                    : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'
                }`}
              >
                {i + 1}
              </Link>
            ))}
          </div>
          
          {currentPage < totalPages ? (
            <Link
              to={`${pathname}?page=${currentPage + 1}`}
              rel="next"
              aria-label="Next page"
              className="p-2 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600 rotate-180" />
            </Link>
          ) : (
            <span aria-hidden="true" className="p-2 border border-gray-100 rounded-xl opacity-30 cursor-not-allowed">
              <ChevronLeft className="w-5 h-5 text-gray-600 rotate-180" />
            </span>
          )}
        </nav>
      )}

      {/* Guide (admin intro text) and FAQ, below the listings, page 1 only */}
      {pageContent && urlPageNumber === 1 && introText && introText.trim().length > 0 && (
        <section className="border-t border-gray-200 pt-8 space-y-3">
          {pageContent.guideHeading && (
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">{pageContent.guideHeading}</h2>
          )}
          {introText.trim().split(/\n{2,}/).map((para, idx) => {
            const text = para.trim();
            return text.startsWith('### ') ? (
              <h3 key={idx} className="text-lg font-bold text-gray-900 pt-3">{text.slice(4).trim()}</h3>
            ) : (
              <p key={idx} className="text-gray-500 whitespace-pre-line">{text}</p>
            );
          })}
        </section>
      )}

      {pageContent && urlPageNumber === 1 && pageContent.faqs.length > 0 && (
        <section className="space-y-8 pt-8 pb-4">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
            <p className="text-gray-600">{pageContent.faqSubtitle}</p>
          </div>
          <div className="space-y-4">
            {pageContent.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm transition-all duration-300">
                  <button
                    type="button"
                    onClick={() => { if (!isOpen) track('faq', { v: String(faq.q).slice(0, 40) }); setOpenFaqIndex(isOpen ? null : idx); }}
                    aria-expanded={isOpen}
                    className="w-full text-left p-6 flex justify-between items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e90b35] focus-visible:ring-inset"
                  >
                    <h3 className="font-bold text-lg text-gray-900">{faq.q}</h3>
                    <ChevronDown className={`w-5 h-5 text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  <div
                    className="transition-all duration-300 ease-in-out"
                    style={{ maxHeight: isOpen ? '500px' : '0', opacity: isOpen ? 1 : 0 }}
                  >
                    <div className="p-6 pt-0 text-gray-600 text-sm leading-relaxed">{faq.a}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Categories & Dining Guides for Restaurants and Locations */}
      {isUnderRestaurants && (
        <div className="mt-12 space-y-12">
          {/* Location Area Guide & FAQs (When on a specific location page) */}
          {currentGuide && !pageContent && (
            <section className="bg-white border border-gray-100 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-red-50 text-[#e90b35] rounded-full text-xs font-bold uppercase tracking-wider">
                  <MapPin className="w-3.5 h-3.5" />
                  Area Dining Guide
                </div>
                <h2 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">
                  Halal Dining in {formattedCategory}, Ottawa
                </h2>
                <p className="text-gray-600 leading-relaxed text-sm md:text-base">
                  {currentGuide.guide}
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                {currentGuide.highlights.map((highlight, idx) => (
                  <div key={idx} className="bg-gray-50 rounded-2xl p-4 border border-gray-100/80">
                    <p className="text-xs md:text-sm font-semibold text-gray-800">
                      ✨ {highlight}
                    </p>
                  </div>
                ))}
              </div>

              {/* FAQs */}
              <div className="pt-4 border-t border-gray-100 space-y-4">
                <h3 className="text-lg font-bold text-gray-900">Frequently Asked Questions</h3>
                <div className="space-y-3">
                  {currentGuide.faqs.map((faq, idx) => (
                    <div key={idx} className="bg-gray-50/70 rounded-2xl p-4 border border-gray-100">
                      <p className="font-semibold text-sm text-gray-900 mb-1">Q: {faq.q}</p>
                      <p className="text-sm text-gray-600 leading-relaxed">{faq.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Browse by Location (Show on All Restaurants & Location Pages) */}
          <section className="space-y-6 pt-4 pb-2">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
                {isLocationCategory ? 'Explore Other Ottawa Neighborhoods' : 'Browse by Location'}
              </h2>
              {pageContent?.browseTexts?.location ? (
                pageContent.browseTexts.location.map((t, i) => <p key={i} className="text-gray-500">{t}</p>)
              ) : (
                <p className="text-gray-500">{BROWSE_DEFAULT_TEXTS.location}</p>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {RESTAURANT_AREAS.map((area) => ({ name: area.label, slug: area.slug })).filter((item) => isSubpageLinkable(item.slug)).map((item) => {
                const displayCount = filterCounts.neighborhoods[item.slug] || 0;
                const isCurrent = formattedCategory.toLowerCase() === item.name.toLowerCase();
                
                return (
                  <Link
                    key={item.slug}
                    to={`/restaurants/${item.slug}`}
                    className={`group flex flex-col items-center justify-center gap-3 py-8 px-4 bg-white border rounded-2xl transition-all duration-300 ${
                      isCurrent
                        ? 'border-[#e90b35] shadow-md ring-1 ring-[#e90b35]'
                        : 'border-gray-100 hover:border-[#e90b35]/20 hover:shadow-md'
                    }`}
                  >
                    <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-[#e90b35] transition-colors group-hover:scale-105 duration-300">
                       <MapPin className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500 mt-1">{displayCount} restaurant{displayCount !== 1 ? 's' : ''}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Browse by Food */}
          <section className="space-y-6 pt-4 pb-2">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Browse by Food Style</h2>
              {pageContent?.browseTexts?.foodStyle ? (
                pageContent.browseTexts.foodStyle.map((t, i) => <p key={i} className="text-gray-500">{t}</p>)
              ) : (
                <p className="text-gray-500">{BROWSE_DEFAULT_TEXTS.foodStyle}</p>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {LISTING_TYPES.filter((item) => isSubpageLinkable(item)).map((item) => {
                const displayCount = filterCounts.types[item] || 0;
                
                return (
                  <Link
                    key={item}
                    to={`/restaurants/${normalizeCompare(item).replace(/\s+/g, '-')}`}
                    className="group flex flex-col items-center justify-center gap-3 py-8 px-4 bg-white border border-gray-100 rounded-2xl hover:border-[#e90b35]/20 hover:shadow-md transition-all duration-300"
                  >
                    <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-[#e90b35] transition-colors">
                       <UtensilsCrossed className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-900">{item}</p>
                      <p className="text-xs text-gray-500 mt-1">{displayCount} listing{displayCount !== 1 ? 's' : ''}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Browse by Cuisine */}
          <section className="space-y-6 pt-4 pb-4">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Browse by Cuisine</h2>
              {pageContent?.browseTexts?.cuisine ? (
                pageContent.browseTexts.cuisine.map((t, i) => <p key={i} className="text-gray-500">{t}</p>)
              ) : (
                <p className="text-gray-500">{BROWSE_DEFAULT_TEXTS.cuisine}</p>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {CUISINES.filter((item) => isSubpageLinkable(item)).map((item) => {
                const displayCount = filterCounts.cuisines[item] || 0;
                
                return (
                  <Link
                    key={item}
                    to={`/restaurants/${normalizeCompare(item).replace(/\s+/g, '-')}`}
                    className="group flex flex-col items-center justify-center gap-3 py-8 px-4 bg-white border border-gray-100 rounded-2xl hover:border-[#e90b35]/20 hover:shadow-md transition-all duration-300"
                  >
                    <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-[#e90b35] transition-colors">
                       <Utensils className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-900">{item}</p>
                      <p className="text-xs text-gray-500 mt-1">{displayCount} listing{displayCount !== 1 ? 's' : ''}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
