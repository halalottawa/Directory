import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, Newspaper, ChevronRight, ChevronLeft, Star, User, Clock, ChevronDown, Utensils } from 'lucide-react';
import { getGeneralSettings } from '../services/publicSettings';
import { Listing, NewsArticle } from '../types';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORIES, DEMO_LISTINGS, DEMO_NEWS } from '../constants';

const HOME_TILE_LABELS: Record<string, string> = { Restaurants: 'Halal Restaurants', Grocery: 'Halal Grocery', Butchers: 'Halal Butchers', Schools: 'Islamic Schools', Clothing: 'Islamic Clothing', Organizations: 'Muslim Organizations' };
/** Shorter tile labels shown on mobile only. */
const HOME_TILE_LABELS_MOBILE: Record<string, string> = { Restaurants: 'Restaurants', Grocery: 'Grocery', Schools: 'Schools', Clothing: 'Clothing', Organizations: 'Organizations' };
import { formatDate } from '../utils/dateFormatter';
import { getListingUrl, getAbsoluteUrl, getCanonicalUrl, normalizeCategoryToSlug, isListingClosedOrDeleted } from '../utils/url';
import { buildHomeStructuredData } from '../utils/structuredData';
import { useAuth } from '../context/AuthContext';
import { isAppWrapper } from '../utils/platform';
import { SEO } from '../components/SEO';
import { Helmet } from 'react-helmet-async';
import { getOptimizedImageUrl } from '../utils/imageUtils';
import { getPlainText, getExcerpt } from '../utils/textUtils';
import { ArticleAd } from '../components/ArticleAd';
import { HomeSearch } from '../components/HomeSearch';
import { HOME_ABOUT_HEADING, HOME_ABOUT_PARAGRAPHS, HOME_ABOUT_FAQS } from '../utils/homeAbout';
import { HOME_HERO_SECTION_CLASS, getHomeHeroSubtitle } from '../utils/homeHero';
import { saveSSREmbeddedData } from '../utils/ssrStateCache';
import {
  getImageUrl,
  getImageSrcSet,
  getUntransformedImageUrl,
  GLOBAL_HERO_IMAGE_PATH,
  HERO_IMAGE_WIDTHS,
  HERO_IMAGE_SIZES,
  CARD_IMAGE_WIDTHS,
  CARD_IMAGE_SIZES,
} from '../config/images';

const faqs = [
  {
    question: "How is halal status represented on listings?",
    answer: "Listings are submitted by business owners and community members and reviewed by our moderators using available information such as community reporting, certification details where provided, and direct business details. Because menus, suppliers, and ownership can change, visitors are encouraged to confirm specific halal practices directly with the business."
  },
  {
    question: "How can I browse by category or neighbourhood?",
    answer: "You can use the category icons or top navigation to browse Ottawa halal restaurants, mosques, grocery stores, butchers, clothing stores, Islamic schools, and Muslim organizations. Within the Restaurants directory and footer, you can also browse neighbourhood pages for Orléans, Kanata, Barrhaven, and Downtown Ottawa, or use the search bar to look up a specific place."
  },
  {
    question: "How is listing information updated?",
    answer: "Registered users can submit new listings from their account, and business owners or community members can report outdated details or request updates by emailing info@halalottawa.ca. All submitted listings and updates are reviewed by moderators before appearing in the public directory."
  },
  {
    question: "How do I add my business to the directory?",
    answer: "You can add your business by clicking the \"Add Listing\" button or the \"+\" icon in the top right corner. Ensure you have an account and are logged in to submit your business details for approval."
  },
  {
    question: "Is it free to list my business?",
    answer: "Yes! Basic listings are completely free. We also offer premium features to stand out and attract more customers, which you can explore in your dashboard."
  },
  {
    question: "How are listings approved?",
    answer: "Our community moderators review all submitted listings within 24-48 hours. They verify the information to ensure quality standards our community expects."
  }
];

const FAQItem: React.FC<{ question: string, answer: string, isOpen: boolean, onToggle: () => void }> = ({ question, answer, isOpen, onToggle }) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm transition-all duration-300">
      <button 
        onClick={onToggle} 
        aria-expanded={isOpen}
        className="w-full text-left p-6 flex justify-between items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e90b35] focus-visible:ring-inset"
      >
        <h3 className="font-bold text-lg text-gray-900">{question}</h3>
        <ChevronDown className={`w-5 h-5 text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      <div 
        className="transition-all duration-300 ease-in-out"
        style={{ maxHeight: isOpen ? '500px' : '0', opacity: isOpen ? 1 : 0 }}
      >
        <div className="p-6 pt-0 text-gray-600 text-sm leading-relaxed">
          {answer}
        </div>
      </div>
    </div>
  );
};

let cachedInitialHomeData: any = undefined;
function consumeInitialHomeData(): any {
  if (cachedInitialHomeData !== undefined) {
    return cachedInitialHomeData;
  }
  if (typeof window !== 'undefined' && (window as any).__INITIAL_ROUTE_TYPE__ === 'home') {
    const data = (window as any).__INITIAL_DATA__ || null;
    if (data?.settings) {
      (window as any).__INITIAL_SETTINGS__ = data.settings;
    }
    if (Array.isArray(data?.listings) && data.listings.length > 0) {
      saveSSREmbeddedData('/', {
        listings: data.listings,
        totalCount: data.listings.length,
        page: 1,
        isPartial: true,
      });
    }
    delete (window as any).__INITIAL_DATA__;
    delete (window as any).__INITIAL_ROUTE_TYPE__;
    cachedInitialHomeData = data;
    return data;
  }
  cachedInitialHomeData = null;
  return null;
}

export const Home: React.FC = () => {
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const { user } = useAuth();
  const [isApp, setIsApp] = useState(false);

  const scrollPrevCategories = () => {
    if (categoryScrollRef.current) {
      categoryScrollRef.current.scrollBy({ left: -260, behavior: 'smooth' });
    }
  };

  const scrollNextCategories = () => {
    if (categoryScrollRef.current) {
      categoryScrollRef.current.scrollBy({ left: 260, behavior: 'smooth' });
    }
  };

  const [initData] = useState(() => consumeInitialHomeData());

  const [loading, setLoading] = useState(!initData);
  const initialSSRGuardRef = useRef(Boolean(initData && (initData.listings || initData.news)));
  const [featuredListings, setFeaturedListings] = useState<Listing[]>(
    initData?.listings ? initData.listings.slice(0, 8) : []
  );
  const [latestNews, setLatestNews] = useState<NewsArticle[]>(
    initData?.news ? initData.news.slice(0, 6) : []
  );
  const [heroImageUrl, setHeroImageUrl] = useState<string>(initData?.settings?.heroImageUrl || '');
  const [placeCount, setPlaceCount] = useState<number | null>(typeof initData?.totalCount === 'number' ? initData.totalCount : null);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>(initData?.categoryCounts || {});
  const navigate = useNavigate();

  const renderListingCard = (listing: Listing) => (
    <Link
      key={listing.id}
      to={getListingUrl(listing)}
      className="min-w-[240px] md:min-w-0 bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-50 group hover:shadow-md transition-all outline-none focus:ring-2 focus:ring-[#e90b35]"
    >
      <div className="relative aspect-[2/1] w-full bg-gray-100">
        {listing.photos?.[0] ? (
          <img 
             src={getImageUrl(listing.photos[0], 480)} 
             srcSet={getImageSrcSet(listing.photos[0], CARD_IMAGE_WIDTHS)}
             sizes={CARD_IMAGE_SIZES}
             alt={listing.name} 
             className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
             loading="lazy"
             width="480"
             height="240"
             decoding="async"
             onError={(e) => {
               const fallback = getUntransformedImageUrl(listing.photos[0]);
               if (fallback && e.currentTarget.src !== fallback) {
                 e.currentTarget.removeAttribute('srcset');
                 e.currentTarget.src = fallback;
               }
             }}
           />
        ) : (
          <div className="w-full h-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-600 text-xs font-medium">No Image</span>
          </div>
        )}
        {listing.isFeatured && (
          <div className="absolute top-3 left-3 bg-[#e90b35] text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-widest animate-pulse">Featured</div>
        )}
        {Number(listing.reviewCount) > 0 && Number(listing.averageRating) > 0 && (
          <div className="absolute bottom-3 right-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg flex items-center gap-1 text-xs font-bold">
            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" aria-hidden="true" />
            <span>{Number(listing.averageRating).toFixed(1)}</span>
            <span className="sr-only">out of 5, {listing.reviewCount} reviews</span>
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-bold leading-tight line-clamp-1">{listing.name}</h3>
        <div className="text-gray-600 text-xs font-semibold mt-2 flex items-center justify-between flex-wrap gap-2">
          <span className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-[#e90b35]" />
            <span>{listing.address ? listing.address.split(',')[0] : 'Ottawa, ON'}</span>
          </span>
        </div>
      </div>
    </Link>
  );

  const [popularListings, setPopularListings] = useState<Listing[]>([]);
  useEffect(() => {
    let active = true;
    fetch('/api/popular-listings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !Array.isArray(d?.listings)) return;
        setPopularListings(d.listings.filter((l: any) => !isListingClosedOrDeleted(l)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);


  useEffect(() => {
    setIsApp(isAppWrapper());

    // When initial SSR data is embedded in window.__INITIAL_DATA__, make no data request on first load
    // (only refresh the category tile counts, since the homepage HTML is prerendered at deploy time).
    if (initialSSRGuardRef.current) {
      initialSSRGuardRef.current = false;
      fetch('/api/home')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.categoryCounts && typeof d.categoryCounts === 'object') setCategoryCounts(d.categoryCounts);
        })
        .catch(() => {});
      return;
    }

    const fetchHomeData = async () => {
      try {
        if (!initData) {
          setLoading(true);
        }

        try {
          const settings = await getGeneralSettings();
          if (settings?.heroImageUrl) setHeroImageUrl(settings.heroImageUrl);
        } catch (settingsErr) {
          console.warn("Failed to load general settings:", settingsErr);
        }

        const res = await fetch('/api/home');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (typeof data.totalCount === 'number') setPlaceCount(data.totalCount);
        if (data.categoryCounts && typeof data.categoryCounts === 'object') setCategoryCounts(data.categoryCounts);

        const parseTime = (val: any): number => {
          if (!val) return 0;
          if (typeof val === 'number') return val;
          if (typeof val.toDate === 'function') return val.toDate().getTime();
          if (typeof val.seconds === 'number') return val.seconds * 1000;
          const d = new Date(val);
          return isNaN(d.getTime()) ? 0 : d.getTime();
        };

        const listingsData: Listing[] = (Array.isArray(data.listings) ? data.listings : []).filter(
          (l: any) => !isListingClosedOrDeleted(l)
        );
        const sortedListings = listingsData
          .sort((a, b) => parseTime(b.createdAt) - parseTime(a.createdAt))
          .slice(0, 8);
        setFeaturedListings(sortedListings.length > 0 ? sortedListings : [...DEMO_LISTINGS].filter((l) => !isListingClosedOrDeleted(l)).sort((a, b) => parseTime(b.createdAt) - parseTime(a.createdAt)).slice(0, 8));

        const newsData: NewsArticle[] = (Array.isArray(data.news) ? data.news : []).map((d: any) => ({
          id: d.id,
          title: d.title || '',
          slug: d.slug || d.id,
          excerpt: getExcerpt(d.excerpt || d.content, 160),
          content: '',
          coverImage: d.coverImage || '',
          publishDate: d.publishDate || d.createdAt || null,
          author: d.author || 'Youssef Agrebi',
          isApproved: d.isApproved ?? true,
          createdAt: d.createdAt || null
        } as unknown as NewsArticle));

        const mergedNewsMap = new Map<string, NewsArticle>();
        DEMO_NEWS.forEach(item => mergedNewsMap.set(item.id, item));
        newsData.forEach(item => {
          mergedNewsMap.set(item.id, item);
          if (item.slug) {
            const demoItem = DEMO_NEWS.find(d => d.slug === item.slug);
            if (demoItem) mergedNewsMap.delete(demoItem.id);
          }
        });

        const sortedNews = Array.from(mergedNewsMap.values())
          .sort((a, b) => {
            const dateB = new Date(b.publishDate || b.createdAt || 0).getTime();
            const dateA = new Date(a.publishDate || a.createdAt || 0).getTime();
            return dateB - dateA;
          })
          .slice(0, 6);
        setLatestNews(sortedNews);
      } catch (error) {
        console.error("Error fetching home data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, [user]);

  return (
    <div className="w-full">
      <Helmet>
        <meta name="man-site-verification" content="a2a54c227a8165de30c8765717af49c3" />
      </Helmet>
      <SEO 
        title="Halal Ottawa - Halal Places in Ottawa"
        description="Discover verified Halal restaurants, cafes, mosques, grocery stores, schools, and Muslim organizations in Ottawa. Stay connected with local community news."
        canonicalUrl={getCanonicalUrl("/")}
        disableSuffix={true}
        ogImage={getImageUrl(heroImageUrl || GLOBAL_HERO_IMAGE_PATH, 750)}
        structuredData={buildHomeStructuredData("Discover verified Halal restaurants, cafes, mosques, grocery stores, schools, and Muslim organizations in Ottawa. Stay connected with local community news.")}
      />

      {isApp ? (
        <div className="w-full max-w-2xl mx-auto px-4 pt-4 pb-2">
          <HomeSearch variant="app" />
        </div>
      ) : (
        <section className={HOME_HERO_SECTION_CLASS}>
          <div className="absolute inset-0 z-0 overflow-hidden">
            <img 
              src={getImageUrl(heroImageUrl || GLOBAL_HERO_IMAGE_PATH, 750)}
              srcSet={getImageSrcSet(heroImageUrl || GLOBAL_HERO_IMAGE_PATH, HERO_IMAGE_WIDTHS)}
              sizes={HERO_IMAGE_SIZES}
              alt="Ottawa Sunset" 
              className="w-full h-full object-cover brightness-[0.45] saturate-[1.2]"
              fetchPriority="high"
              loading="eager"
              decoding="sync"
              width="750"
              height="564"
              onError={(e) => {
                const fallback = getUntransformedImageUrl(heroImageUrl || GLOBAL_HERO_IMAGE_PATH);
                if (fallback && e.currentTarget.src !== fallback) {
                  e.currentTarget.removeAttribute('srcset');
                  e.currentTarget.src = fallback;
                }
              }}
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/65 to-transparent" />
            <div className="absolute inset-0 bg-black/55" />
          </div>

          <div className="relative z-10 w-full max-w-3xl mx-auto text-center space-y-6">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white tracking-tight drop-shadow-lg leading-tight">
              Halal Places in Ottawa
            </h1>
            <p className="text-white/95 text-sm md:text-lg max-w-xl mx-auto font-medium drop-shadow-md">
              {getHomeHeroSubtitle(placeCount)}
            </p>
            <div className="w-full max-w-2xl mx-auto">
              <HomeSearch variant="hero" />
            </div>
          </div>
        </section>
      )}

      {/* Main Content Container with standard padding and maximum width */}
      <div className="max-w-7xl xl:max-w-[1400px] mx-auto px-4 md:px-8 pb-12 space-y-8 md:space-y-12">
        <ArticleAd />

        {/* Categories - Merged Single Responsive Component */}
        <section className="space-y-4 mb-8">
          <div className="relative group">
            <button 
              onClick={scrollPrevCategories}
              aria-label="Scroll categories left"
              className="hidden md:flex absolute -left-6 top-1/2 -translate-y-1/2 shrink-0 w-8 h-8 bg-white/95 backdrop-blur-sm border border-gray-200/80 shadow-sm rounded-full items-center justify-center text-gray-500 hover:text-[#c4082c] transition-all duration-300 hover:scale-110 hover:bg-white z-10"
            >
              <ChevronLeft className="w-4 h-4 transition-transform hover:-translate-x-0.5" />
            </button>
            <div className="md:overflow-x-auto md:py-2 scroll-smooth scrollbar-hide" ref={categoryScrollRef}>
              <div className="grid grid-cols-3 md:flex gap-3">
                {CATEGORIES.map((cat, i) => (
                  <div key={cat} className={`flex-1 md:min-w-[130px] ${i >= 6 ? 'hidden md:block' : ''}`}>
                    <Link
                      to={`/${normalizeCategoryToSlug(cat)}`}
                      aria-label={`Browse ${HOME_TILE_LABELS[cat] || cat}`}
                      className="flex flex-col items-center gap-2 p-4 bg-white border border-gray-50 rounded-2xl hover:shadow-md transition-all h-full outline-none focus:ring-2 focus:ring-[#e90b35] active:scale-95"
                    >
                      <div className="w-10 h-10 bg-red-50 rounded-full flex items-center justify-center text-[#e90b35]">
                        <CategoryIcon category={cat as any} className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600 text-center leading-tight"><span className="md:hidden">{HOME_TILE_LABELS_MOBILE[cat] || HOME_TILE_LABELS[cat] || cat}</span><span className="hidden md:inline">{HOME_TILE_LABELS[cat] || cat}</span></span>
                      {typeof categoryCounts[normalizeCategoryToSlug(cat)] === 'number' && (
                        <span className="text-[11px] text-gray-400 leading-tight">
                          {categoryCounts[normalizeCategoryToSlug(cat)]} {categoryCounts[normalizeCategoryToSlug(cat)] === 1 ? 'listing' : 'listings'}
                        </span>
                      )}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
            <button 
              onClick={scrollNextCategories}
              aria-label="Scroll categories right"
              className="hidden md:flex absolute -right-6 top-1/2 -translate-y-1/2 shrink-0 w-8 h-8 bg-white/95 backdrop-blur-sm border border-gray-200/80 shadow-sm rounded-full items-center justify-center text-gray-500 hover:text-[#c4082c] transition-all duration-300 hover:scale-110 hover:bg-white z-10"
            >
              <ChevronRight className="w-4 h-4 transition-transform hover:translate-x-0.5" />
            </button>
          </div>
        </section>

      {/* About Halal Ottawa */}
      <section aria-label={HOME_ABOUT_HEADING} className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 md:p-8 space-y-4">
        <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-tight">{HOME_ABOUT_HEADING}</h2>
        {HOME_ABOUT_PARAGRAPHS.map((parts, pi) => (
          <p key={pi} className="text-gray-600 text-[15px] leading-relaxed">
            {parts.map((part, i) => typeof part === 'string'
              ? <React.Fragment key={i}>{part}</React.Fragment>
              : <Link key={i} to={part.href} className="text-[#e90b35] font-semibold hover:underline">{part.text}</Link>)}
          </p>
        ))}
        <div className="space-y-3 pt-1">
          {HOME_ABOUT_FAQS.map((faq, idx) => (
            <details key={idx} open={idx === 0} className="group border border-gray-100 rounded-2xl px-5 py-4">
              <summary className="flex justify-between items-center gap-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <h3 className="text-base font-bold text-gray-900">{faq.q}</h3>
                <ChevronDown className="w-5 h-5 shrink-0 text-gray-500 transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pt-3 text-gray-600 text-sm leading-relaxed">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Popular this week (most viewed listings over the last 7 to 14 days) */}
      {popularListings.length >= 4 && (
        <section className="space-y-4 content-visibility-auto">
          <div className="flex justify-between items-end">
            <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-tight">Popular this week</h2>
          </div>
          <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible pb-4 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
            {popularListings.slice(0, popularListings.length >= 8 ? 8 : 4).map((listing) => renderListingCard(listing))}
          </div>
        </section>
      )}

      {/* Latest Listings */}
      <section className="space-y-4 content-visibility-auto">
        <div className="flex justify-between items-end">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-tight">Latest Listings</h2>
        </div>
        <div className="flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto md:overflow-visible pb-4 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-hide">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="min-w-[240px] md:min-w-0 bg-white rounded-3xl overflow-hidden border border-gray-100/60 flex flex-col shadow-sm">
                <div className="animate-pulse bg-gray-200 aspect-[2/1] w-full" />
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="animate-pulse bg-gray-200 h-4 w-3/4 rounded-md" />
                  <div className="animate-pulse bg-gray-200 h-3 w-1/2 rounded-md mt-2" />
                </div>
              </div>
            ))
          ) : featuredListings.length > 0 ? (
            featuredListings.map((listing, idx) => (
              renderListingCard(listing)
            ))
          ) : (
            <div className="w-full col-span-full bg-gray-50 border border-gray-100 rounded-3xl p-8 flex flex-col items-center justify-center text-center">
              <Utensils className="w-8 h-8 text-gray-400 mb-2" />
              <p className="text-gray-600 text-sm font-medium">No listings at the moment.</p>
            </div>
          )}
        </div>
      </section>

      <ArticleAd />

      {/* Latest News */}
      <section className="space-y-4 content-visibility-auto">
        <div className="flex justify-between items-end">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 leading-tight">Latest News</h2>
          <Link 
            to="/news" 
            className="text-[#c4082c] hover:text-[#9e0623] focus:text-[#9e0623] text-sm md:text-base font-semibold hover:underline decoration-2 underline-offset-4"
            aria-label="View all news articles"
          >
            View all
          </Link>
        </div>
        <div className="space-y-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 md:space-y-0">
          {loading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="bg-white border border-gray-100 flex md:flex-col gap-4 md:gap-0 p-3 md:p-0 rounded-2xl md:rounded-3xl overflow-hidden shadow-sm">
                <div className="animate-pulse bg-gray-200 w-24 h-24 md:w-full md:h-48 aspect-square md:aspect-none shrink-0 rounded-xl md:rounded-none" />
                <div className="flex-1 space-y-3 py-1 md:p-5 flex flex-col justify-between">
                  <div>
                    <div className="animate-pulse bg-gray-200 h-4 w-5/6 rounded-md" />
                    <div className="animate-pulse bg-gray-200 h-3 w-2/3 rounded-md hidden md:block mt-2" />
                  </div>
                  <div className="animate-pulse bg-gray-200 h-3 w-1/3 rounded-md mt-2" />
                </div>
              </div>
            ))
          ) : latestNews.length > 0 ? (
            latestNews.map((news, index) => (
              <Link
                key={news.id}
                to={`/news/${news.slug || news.id}`}
                className={`bg-white hover:shadow-md transition-all border border-gray-50 group flex md:flex-col gap-4 md:gap-0 p-3 md:p-0 rounded-2xl md:rounded-3xl overflow-hidden shadow-sm outline-none focus:ring-2 focus:ring-[#e90b35] ${index >= 3 ? 'hidden md:flex' : ''}`}
              >
                <div className="relative w-24 h-24 md:w-full md:h-48 aspect-square md:aspect-none shrink-0 bg-gray-100">
                  {news.coverImage && news.coverImage.trim() !== '' ? (
                    <img 
                      src={getImageUrl(news.coverImage, 480)} 
                      srcSet={getImageSrcSet(news.coverImage, CARD_IMAGE_WIDTHS)}
                      sizes="(max-width: 767px) 96px, (max-width: 1023px) 50vw, 33vw"
                      alt={news.title} 
                      className="w-full h-full object-cover rounded-xl md:rounded-none group-hover:scale-105 transition-transform duration-500" 
                      loading="lazy"
                      width="400"
                      height="192"
                      decoding="async"
                      onError={(e) => {
                        const fallback = getUntransformedImageUrl(news.coverImage);
                        if (fallback && e.currentTarget.src !== fallback) {
                          e.currentTarget.removeAttribute('srcset');
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 flex items-center justify-center rounded-xl md:rounded-none">
                      <span className="text-gray-600 text-[10px] md:text-xs font-medium">No Image</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 flex flex-col justify-between py-1 md:p-5">
                  <div>
                    <h3 className="font-bold leading-tight">{news.title}</h3>
                    <div className="hidden md:block">
                      <p className="text-gray-600 text-sm line-clamp-2 leading-relaxed mt-2">{news.excerpt || getExcerpt(news.content, 160)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-3 md:mt-4 text-xs text-gray-600 font-semibold">
                    <span className="flex items-center gap-1.5"><Clock className="w-3 h-3 text-gray-600" strokeWidth={2.5} /><span>{formatDate(news.publishDate || news.createdAt)}</span></span>
                    {(news.author || 'Youssef Agrebi') && (
                      <span 
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate('/author/youssef-agrebi');
                        }}
                        className="flex items-center gap-1.5 text-gray-600 hover:text-[#c4082c] focus:text-[#c4082c] font-medium transition-colors cursor-pointer"
                        title="View author profile"
                      >
                        <User className="w-3 h-3 text-gray-600" strokeWidth={2.5} />
                        <span className="hover:underline">{`By ${news.author || 'Youssef Agrebi'}`}</span>
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))
          ) : (
            <div className="w-full col-span-full bg-gray-50 border border-gray-100 rounded-3xl p-8 flex flex-col items-center justify-center text-center">
              <Newspaper className="w-8 h-8 text-gray-400 mb-2" />
              <p className="text-gray-600 text-sm font-medium">No news articles published recently.</p>
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="space-y-8 pt-8 pb-4 content-visibility-auto">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold">Frequently Asked Questions</h2>
          <p className="text-gray-600">Everything you need to know about Halal Ottawa</p>
        </div>
        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <FAQItem 
              key={index}
              question={faq.question}
              answer={faq.answer}
              isOpen={openFaqIndex === index}
              onToggle={() => setOpenFaqIndex(openFaqIndex === index ? null : index)}
            />
          ))}
        </div>
      </section>
      </div>
    </div>
  );
};
