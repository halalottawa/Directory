import React, { useState, useEffect, useRef } from 'react';
import { Link, Navigate, useSearchParams, useParams, useLocation } from 'react-router-dom';
import { MapPin, Star, Filter, Plus, Search, ChevronLeft, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Listing } from '../types';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORIES, DEMO_LISTINGS, LISTING_TYPES, CUISINES } from '../constants';
import { getListingUrl, getAbsoluteUrl, getCanonicalUrl, deduplicateListingsByCanonicalUrl, formatAddressWithoutProvinceAndPostalCode, isListingClosedOrDeleted } from '../utils/url';
import { buildCategoryStructuredData } from '../utils/structuredData';
import { getOptimizedImageUrl } from '../utils/imageUtils';
import { SEO } from '../components/SEO';
import { getCategoryPageContent } from '../utils/categoryPageContent';
import { getApiUrl, isAppWrapper } from '../utils/platform';
import { getSSREmbeddedForPath, getSSREmbeddedMatchingListings, saveSSREmbeddedData } from '../utils/ssrStateCache';
import { track } from '../utils/siteTracking';

const getCleanCategoriesAndTags = (listing: any) => {
  const findCanonical = (val: string, list: readonly any[]): string | undefined => {
    const lower = val.toLowerCase().trim();
    return list.find(item => String(item).toLowerCase().trim() === lower);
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

export const Listings: React.FC = () => {
  const { user } = useAuth();

  const { subcategory } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [ssrMeta, setSsrMeta] = useState<{ totalCount: number; page: number; isPartial: boolean } | null>(() => {
    if (
      typeof window !== 'undefined' &&
      ((window as any).__INITIAL_ROUTE_TYPE__ === 'listings' || (window as any).__INITIAL_ROUTE_TYPE__ === 'category') &&
      Array.isArray((window as any).__INITIAL_DATA__?.listings)
    ) {
      const initData = (window as any).__INITIAL_DATA__;
      return {
        totalCount: typeof initData.totalCount === 'number' ? initData.totalCount : initData.listings.length,
        page: typeof initData.page === 'number' ? initData.page : 1,
        isPartial: Boolean(initData.isPartial),
      };
    }
    return null;
  });
  const [rawListings, setRawListings] = useState<Listing[]>(() => {
    if (
      typeof window !== 'undefined' &&
      ((window as any).__INITIAL_ROUTE_TYPE__ === 'listings' || (window as any).__INITIAL_ROUTE_TYPE__ === 'category') &&
      Array.isArray((window as any).__INITIAL_DATA__?.listings)
    ) {
      const initData = (window as any).__INITIAL_DATA__;
      saveSSREmbeddedData('/listings', initData);
      delete (window as any).__INITIAL_DATA__;
      delete (window as any).__INITIAL_ROUTE_TYPE__;
      return initData.listings;
    }
    return [];
  });
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(() =>
    rawListings.length > 0 ? 'success' : 'loading'
  );
  const [retryToken, setRetryToken] = useState(0);
  const initialSSRGuardRef = useRef<boolean>(rawListings.length > 0);
  const itemsPerPage = 18;
  const [activeCategories, setActiveCategories] = useState<string[]>(() => {
    const cats = searchParams.getAll('category');
    return cats.length > 0 ? cats : ['All'];
  });
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(() => {
    const page = searchParams.get('page');
    return page ? parseInt(page, 10) : 1;
  });

  // Sync searchParams with state
  useEffect(() => {
    const cats = searchParams.getAll('category');
    setActiveCategories(cats.length > 0 ? cats : ['All']);
    const search = searchParams.get('search') || '';
    setSearchQuery(search);
    const page = searchParams.get('page');
    setCurrentPage(page ? parseInt(page, 10) : 1);
  }, [searchParams, location.pathname, subcategory]);

  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    if (newPage > 1) {
      newParams.set('page', newPage.toString());
    } else {
      newParams.delete('page');
    }
    setSearchParams(newParams);
  };

  const handleCategoryChange = (category: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('category');
    newParams.delete('page');
    
    if (category !== 'All') {
      newParams.set('category', category);
    }
    
    setSearchParams(newParams);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('page');
    if (!query) {
      newParams.delete('search');
    } else {
      newParams.set('search', query);
    }
    setSearchParams(newParams);
  };

  useEffect(() => {
    const needsFullDataset =
      !initialSSRGuardRef.current ||
      Boolean(user) ||
      Boolean(searchQuery.trim()) ||
      !activeCategories.includes('All') ||
      (ssrMeta?.isPartial && currentPage !== (ssrMeta.page || 1)) ||
      retryToken > 0;

    if (!needsFullDataset) {
      initialSSRGuardRef.current = false;
      setFetchStatus('success');
      return;
    }
    initialSSRGuardRef.current = false;

    let isMounted = true;
    const activeControllers: AbortController[] = [];

    const parseTime = (val: any): number => {
      if (!val) return 0;
      if (typeof val === 'number') return val;
      if (typeof val.toDate === 'function') return val.toDate().getTime();
      if (typeof val.seconds === 'number') return val.seconds * 1000;
      const d = new Date(val);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };

    const sortListings = (items: Listing[]): Listing[] => {
      return [...items]
        .filter((l) => !isListingClosedOrDeleted(l))
        .sort((a, b) => {
          if (a.isFeatured && !b.isFeatured) return -1;
          if (!a.isFeatured && b.isFeatured) return 1;
          return parseTime(b.createdAt) - parseTime(a.createdAt);
        });
    };

    const fetchApiWithTimeout = async (): Promise<Listing[]> => {
      const controller = new AbortController();
      activeControllers.push(controller);
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(getApiUrl('/api/listings'), {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          throw new Error(`Expected JSON response, got ${contentType || 'unknown'}`);
        }
        const data = await res.json();
        if (!data || !Array.isArray(data.listings)) {
          throw new Error('Malformed JSON response from /api/listings');
        }
        return sortListings(data.listings as Listing[]);
      } finally {
        clearTimeout(timer);
      }
    };

    const fetchDirectFirestore = async (): Promise<Listing[]> => {
      const [{ collection, query, where, getDocs }, { db }] = await Promise.all([
        import('firebase/firestore'),
        import('../firebase'),
      ]);
      const snap = await Promise.race([
        getDocs(query(collection(db, 'listings'), where('isApproved', '==', true))),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 8000)),
      ]);
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Listing));
      return sortListings(docs);
    };

    const loadListings = async () => {
      setFetchStatus((prev) => (rawListings.length > 0 ? prev : 'loading'));
      try {
        const sorted = await fetchApiWithTimeout();
        if (!isMounted) return;
        setRawListings(sorted);
        setSsrMeta(null);
        setFetchStatus('success');
      } catch (primaryErr) {
        if (!isMounted) return;
        console.error('Error fetching listings from /api/listings:', primaryErr);

        const ssrExact = getSSREmbeddedForPath('/listings');
        const ssrMatches = ssrExact?.listings?.length
          ? sortListings(ssrExact.listings)
          : sortListings(getSSREmbeddedMatchingListings(() => true));

        if (ssrMatches.length > 0 && rawListings.length === 0) {
          setRawListings(ssrMatches);
        }

        try {
          const fsListings = await fetchDirectFirestore();
          if (!isMounted) return;
          setRawListings(fsListings);
          setSsrMeta(null);
          setFetchStatus('success');
          return;
        } catch (fsErr) {
          if (!isMounted) return;
          console.warn('Firestore listings fallback failed, retrying API once:', fsErr);
        }

        try {
          const retried = await fetchApiWithTimeout();
          if (!isMounted) return;
          setRawListings(retried);
          setSsrMeta(null);
          setFetchStatus('success');
          return;
        } catch (retryErr) {
          if (!isMounted) return;
          console.error('Retry /api/listings failed:', retryErr);
        }

        if (rawListings.length > 0 || ssrMatches.length > 0) {
          if (rawListings.length === 0) {
            setRawListings(ssrMatches);
          }
          setFetchStatus('error');
        } else {
          setFetchStatus('error');
        }
      }
    };

    loadListings();

    return () => {
      isMounted = false;
      activeControllers.forEach((c) => {
        try { c.abort(); } catch {}
      });
    };
  }, [user, retryToken, currentPage, searchQuery, activeCategories, ssrMeta?.isPartial, ssrMeta?.page]);

  const filteredListings = React.useMemo(() => {
    // Merge with demo data and deduplicate by canonical URL
    const allListings = deduplicateListingsByCanonicalUrl([...rawListings, ...DEMO_LISTINGS].filter(l => !isListingClosedOrDeleted(l)));
    
    const parseTime = (val: any): number => {
      if (!val) return 0;
      if (typeof val === 'number') return val;
      if (typeof val.toDate === 'function') return val.toDate().getTime();
      if (typeof val.seconds === 'number') return val.seconds * 1000;
      const d = new Date(val);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };

    // Sort allListings: Featured first, then by date
    allListings.sort((a, b) => {
      if (a.isFeatured && !b.isFeatured) return -1;
      if (!a.isFeatured && b.isFeatured) return 1;
      return parseTime(b.createdAt) - parseTime(a.createdAt);
    });
    
    // Filter by category and search query
    let filtered = allListings;
    
    if (!activeCategories.includes('All')) {
      filtered = filtered.filter(l => {
        const listingCategories = Array.isArray(l.category as any) ? (l.category as any) : [l.category];
        return activeCategories.some(cat => listingCategories.includes(cat as any));
      });
    }

    if (searchQuery) {
      filtered = filtered.filter(l => 
        l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return filtered;
  }, [rawListings, activeCategories, searchQuery, user]);

  // Admin analytics: record each search term once with its result count (after listings load)
  const trackedSearchRef = React.useRef('');
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q === trackedSearchRef.current || rawListings.length < 20) return;
    const t = window.setTimeout(() => {
      trackedSearchRef.current = q;
      track('search', { q, n: filteredListings.length });
    }, 1200);
    return () => window.clearTimeout(t);
  }, [searchQuery, filteredListings.length, rawListings.length]);

  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [isApp, setIsApp] = useState(false);

  useEffect(() => {
    setIsApp(isAppWrapper());
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const shouldUseInfiniteScroll = isMobile && isApp;

  const isShowingSSRSlice = Boolean(
    ssrMeta?.isPartial &&
    !searchQuery.trim() &&
    activeCategories.includes('All') &&
    currentPage === ssrMeta.page
  );
  const totalCount = isShowingSSRSlice ? ssrMeta!.totalCount : filteredListings.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const currentListings = isShowingSSRSlice
    ? filteredListings.slice(0, itemsPerPage)
    : filteredListings.slice(
        shouldUseInfiniteScroll ? 0 : (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
      );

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

  const hasActiveSearchOrFilter =
    Boolean(searchQuery.trim()) ||
    !activeCategories.includes('All') ||
    currentPage > 1 ||
    Array.from(searchParams.keys()).some((k) =>
      ['search', 'q', 'category', 'suburb', 'location', 'cuisine', 'type', 'sort', 'page', 'filter', 'return_url'].includes(k.toLowerCase())
    );
  const isEmptyState = fetchStatus === 'success' && totalCount === 0;
  const shouldNoindex = hasActiveSearchOrFilter || isEmptyState;
  const pageContent = getCategoryPageContent('/listings');

  // /listings is only kept as the search results page; without a search term it goes home.
  if (!(searchParams.get('search') || '').trim() && !(searchParams.get('q') || '').trim()) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 animate-in fade-in duration-500 max-w-7xl xl:max-w-[1400px] mx-auto">
      <SEO 
        title="All Halal Listings in Ottawa – Full Directory | Halal Ottawa" 
        description="The full Halal Ottawa directory in one list: every mosque, halal grocery store, butcher, Islamic school, organization and restaurant we list in Ottawa and Gatineau." 
        disableSuffix={true}
        canonicalUrl={getCanonicalUrl("/listings")} 
        canonicalPage={currentPage > 1 && !searchQuery.trim() && activeCategories.includes('All') ? currentPage : undefined}
        noindex={shouldNoindex}
        robots={isEmptyState ? "noindex, nofollow" : shouldNoindex ? "noindex, follow" : "index, follow"}
        structuredData={!shouldNoindex ? buildCategoryStructuredData({
          urlPath: "/listings",
          title: "All Halal Listings in Ottawa – Full Directory | Halal Ottawa",
          description: "The full Halal Ottawa directory in one list: every mosque, halal grocery store, butcher, Islamic school, organization and restaurant we list in Ottawa and Gatineau.",
          categoryLabel: "Listings",
          listings: currentListings,
          faqs: pageContent?.faqs,
        }) : undefined}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
        <Link to="/" className="hover:text-[#e90b35] transition-colors">Home</Link>
        <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-gray-400" />
        <span className="font-semibold text-gray-900" aria-current="page">Listings</span>
      </nav>

      <div className="flex justify-between items-center">
        <h1 className="text-2xl md:text-3xl font-bold">Listings</h1>
        <Link 
          to="/listings/add" 
          className="bg-[#e90b35] text-white p-2 md:p-3 rounded-full shadow-lg active:scale-95 transition-all text-sm font-bold flex items-center justify-center hover:bg-[#d00a2f]"
        >
          <Plus className="w-6 h-6 md:w-5 md:h-5" />
        </Link>
      </div>
      {pageContent && <p className="-mt-3 md:-mt-5 text-gray-500">{pageContent.lead}</p>}

      {/* Search & Filter */}
      <div className="space-y-4">
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search halal businesses, mosques, and organizations in Ottawa..."
            className="w-full pl-12 pr-4 py-3 bg-white border border-gray-100 rounded-2xl shadow-sm outline-none focus:ring-2 focus:ring-[#e90b35]"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        <div className="flex md:flex-wrap gap-2 overflow-x-auto pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
          <Link
            to="/listings"
            className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all ${
              activeCategories.includes('All') ? 'bg-[#e90b35] text-white' : 'bg-white text-gray-500 border border-gray-100'
            }`}
          >
            All
          </Link>
          {CATEGORIES.map((cat) => (
            <Link
              key={cat}
              to={`/${cat.toLowerCase()}`}
              className={`px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                activeCategories.includes(cat) ? 'bg-[#e90b35] text-white' : 'bg-white text-gray-500 border border-gray-100'
              }`}
            >
              <CategoryIcon category={cat as any} className="w-4 h-4" />
              {cat}
            </Link>
          ))}
        </div>
      </div>

      {/* Listings Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-4 md:gap-6">
        {currentListings.length > 0 ? (
          currentListings.map((listing, idx) => (
            <Link
              key={listing.id}
              to={getListingUrl(listing)}
              className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-md border border-gray-50 flex flex-col sm:flex-row transition-all group"
            >
              <div className="relative h-48 sm:w-48 sm:h-auto shrink-0 aspect-[16/9] sm:aspect-square bg-gray-100">
                {listing.photos?.[0] ? (
                  <img 
                    src={getOptimizedImageUrl(listing.photos[0], 400, 400)} 
                    alt={listing.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    referrerPolicy="no-referrer" 
                    loading={idx < 4 ? "eager" : "lazy"}
                    fetchPriority={idx < 4 ? "high" : "auto"}
                    width="400"
                    height="400"
                    decoding="async"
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
                    <h2 className="font-bold text-lg leading-tight">{listing.name}</h2>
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
                  {Number(listing.reviewCount) > 0 && (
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
          <div className="col-span-full text-center py-12 space-y-4">
            <p className="text-gray-900 font-semibold">Couldn't load listings — Retry</p>
            <button
              type="button"
              onClick={() => setRetryToken((t) => t + 1)}
              className="inline-block bg-[#e90b35] text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-sm hover:bg-[#d00a2f] transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="col-span-full text-center py-12 space-y-4">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
              <Search className="w-8 h-8" />
            </div>
            <p className="text-gray-500">No listings found matching your criteria.</p>
          </div>
        )}
      </div>

      {/* Infinite Scroll target for mobile */}
      {shouldUseInfiniteScroll && currentPage < totalPages && (
        <div ref={observerTarget} className="h-10 w-full flex justify-center items-center py-4">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-[#e90b35] rounded-full animate-spin"></div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && !shouldUseInfiniteScroll && (
        <div className="flex justify-center items-center gap-1.5 md:gap-2 pt-8 pb-12">
          <button
            onClick={() => handlePageChange(Math.max(currentPage - 1, 1))}
            disabled={currentPage === 1}
            className="p-2 border border-gray-100 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          
          <div className="flex items-center gap-1.5 md:gap-2">
            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i}
                onClick={() => handlePageChange(i + 1)}
                 className={`w-9 h-9 md:w-10 md:h-10 rounded-xl font-bold text-xs md:text-sm transition-all ${
                  currentPage === i + 1 
                    ? 'bg-[#e90b35] text-white' 
                    : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <button
            onClick={() => handlePageChange(Math.min(currentPage + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-2 border border-gray-100 rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600 rotate-180" />
          </button>
        </div>
      )}
      {pageContent && currentPage === 1 && pageContent.faqs.length > 0 && (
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
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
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
    </div>
  );
};
