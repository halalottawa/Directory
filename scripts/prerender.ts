import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, getDoc, query, where, limit, orderBy, setLogLevel } from 'firebase/firestore';
import { isFirestoreQuotaError, getFallbackListings, getFallbackNews } from '../src/utils/firestoreQuotaFallback';
import {
  renderHomeSSRHtml,
  renderCategorySSRHtml,
  renderListingDetailSSRHtml,
  renderNewsDetailSSRHtml,
  renderNewsListSSRHtml,
  renderFAQSSRHtml,
  renderPrivacyPolicySSRHtml,
  renderTermsSSRHtml,
  renderQiblaSSRHtml,
  renderSavedItemsSSRHtml,
  renderLoginSSRHtml,
  renderAddListingSSRHtml,
  renderAuthorSSRHtml,
  renderNotFoundSSRHtml
} from '../src/utils/ssrTemplates';
import { getExcerpt } from '../src/utils/textUtils';
import { getCanonicalUrl, isListingClosedOrDeleted, selectRelatedListings } from '../src/utils/url';
import {
  buildHomeStructuredData,
  buildCategoryStructuredData,
  buildListingStructuredData,
  buildNewsArticleStructuredData,
  buildNewsListStructuredData,
  buildAuthorStructuredData,
  buildStaticPageStructuredData,
  resolveCategoryLabelFromPath,
  serializeJsonLd,
} from '../src/utils/structuredData';
import { FAQ_ITEMS } from '../src/utils/faqContent';
import { RESTAURANT_SUBCATEGORIES } from '../src/utils/sitemapBuilder';
import { getCategoryPageMeta } from '../src/utils/categoryMeta';
import { getImageUrl, getImageSrcSet, GLOBAL_HERO_IMAGE_PATH, HERO_IMAGE_WIDTHS, HERO_IMAGE_SIZES } from '../src/config/images';
import { LISTING_TYPES, CUISINES } from '../src/constants';

const BASE_URL = 'https://www.halalottawa.ca';

const staticUrls = [
  "/",
  "/listings",
  "/news",
  "/restaurants",
  "/restaurants/orleans",
  "/restaurants/kanata",
  "/restaurants/barrhaven",
  "/restaurants/downtown",
  ...RESTAURANT_SUBCATEGORIES.map(sub => `/restaurants/${sub}`),
  "/mosques",
  "/organizations",
  "/grocery",
  "/clothing",
  "/schools",
  "/butchers",
  "/faq",
  "/terms",
  "/privacy-policy",
  "/tools/qibla",
  "/author/youssef-agrebi"
];

// Helper functions for secure character escaping and robust schema URLs
function escapeHtmlText(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncateDescription(text: string, maxLength = 155): string {
  if (!text || text.length <= maxLength) return text;
  const truncated = text.substring(0, maxLength);
  const lastSpace = truncated.lastIndexOf(' ');
  return (lastSpace > 100 ? truncated.substring(0, lastSpace) : truncated) + '…';
}

function getAbsoluteUrl(urlStr: string): string {
  if (!urlStr) return "https://www.halalottawa.ca/default-og.jpg";
  let url = urlStr;
  
  if (url.includes('.run.app') && !url.startsWith('http')) {
    url = 'https://' + url;
  }

  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    url = url.replace(/ais-pre-o3grau7ukgun6nvnjrynhh-118138859761\.us-east5\.run\.app/gi, 'www.halalottawa.ca');
    url = url.replace(/ais-dev-o3grau7ukgun6nvnjrynhh-118138859761\.us-east5\.run\.app/gi, 'www.halalottawa.ca');
    url = url.replace(/[a-zA-Z0-9-]+\.[a-zA-Z0-9-]+\.run\.app/gi, 'www.halalottawa.ca');
    return url;
  }
  return `https://www.halalottawa.ca${urlStr.startsWith("/") ? "" : "/"}${urlStr}`;
}

function cleanPriceStr(priceVal: any): string {
  if (priceVal === undefined || priceVal === null) return "0";
  const str = String(priceVal).trim();
  if (str.toLowerCase() === 'free' || str === '0') return "0";
  const numOnly = str.replace(/[^0-9.]/g, '');
  return numOnly || "0";
}

function normalizeCategoryToSlug(cat: string): string {
  if (!cat) return 'listings';
  const c = cat.toLowerCase().trim();
  if (c.includes('restaurant')) return 'restaurants';
  if (c.includes('mosque') || c.includes('masjid')) return 'mosques';
  if (c.includes('organization')) return 'organizations';
  if (c.includes('grocery')) return 'grocery';
  if (c.includes('clothing')) return 'clothing';
  if (c.includes('school')) return 'schools';
  if (c.includes('butcher')) return 'butchers';
  return c.trim().replace(/\s+/g, '-').replace(/[^a-z0-9\-]+/g, '');
}

function getPrerenderOptimizedImageUrl(url: string | null | undefined, width: number = 800, height?: number): string | undefined {
  if (!url) return undefined;
  const lowerUrl = url.toLowerCase();
  if (lowerUrl.startsWith('data:') || lowerUrl.endsWith('.svg') || lowerUrl.includes('google.com/images/') || lowerUrl.includes('.gstatic.com/') || lowerUrl.includes('r2.dev') || lowerUrl.includes('r2.cloudflarestorage.com')) {
    return url;
  }
  if (url.includes('googleusercontent.com') || url.includes('ggpht.com')) {
    let baseUrl = url.split('=')[0];
    const params = [];
    if (width) params.push(`w${width}`);
    if (height) params.push(`h${height}`);
    params.push('c');
    return `${baseUrl}=${params.join('-')}`;
  }
  if (url.includes('images.unsplash.com')) {
    try {
      const urlObj = new URL(url);
      urlObj.searchParams.set('w', width.toString());
      if (height) urlObj.searchParams.set('h', height.toString());
      urlObj.searchParams.set('q', '85');
      urlObj.searchParams.set('fit', 'crop');
      urlObj.searchParams.set('auto', 'format');
      return urlObj.toString();
    } catch (e) {
      return url;
    }
  }
  if (url.includes('res.cloudinary.com')) {
    const parts = url.split('/upload/');
    if (parts.length === 2) {
      const transform = `w_${width}${height ? `,h_${height}` : ''},c_fill,q_85,f_auto`;
      return `${parts[0]}/upload/${transform}/${parts[1]}`;
    }
  }
  const params: string[] = [`url=${encodeURIComponent(url)}`, `w=${width}`];
  if (height) params.push(`h=${height}`);
  params.push('q=85');
  return `/api/optimize-image?${params.join('&')}`;
}

// Helper to ensure directory exists
function ensureDirectoryExists(filePath: string) {
  const dirname = path.dirname(filePath);
  if (!fs.existsSync(dirname)) {
    fs.mkdirSync(dirname, { recursive: true });
  }
}

function getNeighborhoodFromAddress(address: string = '', suburb: string = ''): 'orleans' | 'kanata' | 'barrhaven' | 'downtown' | null {
  const normalizedAddr = (address || '').toLowerCase();
  const normalizedSub = (suburb || '').toLowerCase();
  const combined = `${normalizedSub} ${normalizedAddr}`;

  // 1. Direct Postal Code / Forward Sortation Area (FSA) matching
  const fsaMatch = combined.match(/\b([kK][0-2][a-zA-Z])\s?\d/);
  if (fsaMatch) {
    const fsa = fsaMatch[1].toUpperCase();
    if (['K1C', 'K1E', 'K1W', 'K4A'].includes(fsa)) return 'orleans';
    if (['K2K', 'K2L', 'K2M', 'K2T', 'K2S', 'K2V'].includes(fsa)) return 'kanata';
    if (['K2J', 'K2R'].includes(fsa)) return 'barrhaven';
    if (['K1N', 'K1P', 'K1R', 'K1S', 'K1Y', 'K1A', 'K2P', 'K1Z'].includes(fsa)) return 'downtown';
    if (['K2G'].includes(fsa)) {
      if (combined.includes('barrhaven') || combined.includes('chapman') || combined.includes('strandherd') || combined.includes('longfields')) {
        return 'barrhaven';
      }
    }
  }

  // 2. Suburb or Neighborhood Name Keyword Matching
  const orleansKeywords = [
    'orleans', 'orléans', 'convent glen', 'chateauneuf', 'queenswood', 'fallingbrook', 
    'chatelaine village', 'cardinal creek', 'avalon', 'notting gate', 'chapel hill',
    'cumberland', 'blackburn hamlet', 'bilberry creek'
  ];
  if (orleansKeywords.some(keyword => combined.includes(keyword))) return 'orleans';

  const kanataKeywords = [
    'kanata', 'stittsville', 'glen cairn', 'hazeldean', 'beaverbrook', 'katimavik', 
    'morgan\'s grant', 'morgans grant', 'bridlewood', 'emerald meadows', 'carp'
  ];
  if (kanataKeywords.some(keyword => combined.includes(keyword))) return 'kanata';

  const barrhavenKeywords = [
    'barrhaven', 'stonebridge', 'half moon bay', 'chapman mills', 'longfields', 
    'davidson heights', 'jockvale', 'cedarhill', 'orchard estates', 'manotick'
  ];
  if (barrhavenKeywords.some(keyword => combined.includes(keyword))) return 'barrhaven';

  const downtownKeywords = [
    'downtown', 'centretown', 'byward market', 'byward', 'lowertown', 'sandy hill', 
    'the glebe', 'glebe', 'golden triangle', 'lebreton flats', 'hintonburg', 
    'chinatown', 'little italy', 'westboro', 'old ottawa south', 'old ottawa east',
    'centretown west', 'wellington west', 'parliament hill'
  ];
  if (downtownKeywords.some(keyword => combined.includes(keyword))) return 'downtown';

  // 3. Street checks
  const orleansStreets = [
    'st. joseph blvd', 'st joseph blvd', 'st-joseph', 'tenth line', '10th line', 'trim rd', 'trim road',
    'jeanne d\'arc', 'jeanne darc', 'prestone', 'dufount', 'prestwick', 'charette', 'portobello',
    'watters', 'valin', 'charlemagne', 'belcourt', 'cumberland'
  ];
  if (orleansStreets.some(street => normalizedAddr.includes(street))) return 'orleans';
  if (normalizedAddr.includes('innes') && !normalizedAddr.includes('kanata') && !normalizedAddr.includes('barrhaven')) return 'orleans';

  const kanataStreets = [
    'terry fox', 'earl grey', 'campeau', 'march rd', 'march road', 'hazeldean', 
    'eagleson', 'kanata ave', 'castlefrank', 'katimavik road', 'palladium', 'iber rd'
  ];
  if (kanataStreets.some(street => normalizedAddr.includes(street))) return 'kanata';

  const barrhavenStreets = [
    'strandherd', 'marketplace ave', 'berrigan', 'cresthaven', 'chapman mills', 'jockvale'
  ];
  if (barrhavenStreets.some(street => normalizedAddr.includes(street))) return 'barrhaven';
  const blockCheck = normalizedAddr.match(/(\d+)\s+(greenbank|woodroffe)/);
  if (blockCheck && parseInt(blockCheck[1], 10) >= 2800) return 'barrhaven';

  const downtownStreets = [
    'rideau st', 'elgin st', 'laurier ave', 'sparks st', 'dalhousie st', 
    'albert st', 'slater st', 'o\'connor', 'metcalfe', 'kent st', 'lyon st', 
    'gloucester st', 'cooper st', 'lisgar st', 'gladstone', 'somerset st',
    'wellington st', 'preston st', 'clarence st', 'george st', 'york st',
    'queen st', 'bank st'
  ];
  if (downtownStreets.some(street => normalizedAddr.includes(street))) {
    if (normalizedAddr.includes('bank st')) {
      const bankMatch = normalizedAddr.match(/(\d+)\s+bank\s+st/);
      if (bankMatch) {
        const num = parseInt(bankMatch[1], 10);
        if (num < 1300) return 'downtown';
        return null;
      }
    }
    return 'downtown';
  }

  return null;
}

async function prerender() {
  console.log("Starting Static Site Generation (SSG) / Prerendering...");
  
  const distPath = path.resolve(process.cwd(), 'dist');
  const templatePath = path.resolve(distPath, 'index.html');
  
  if (!fs.existsSync(templatePath)) {
    console.error("Error: dist/index.html not found! Run 'vite build' first.");
    process.exit(1);
  }
  
  const baseTemplate = fs.readFileSync(templatePath, 'utf-8');
  try {
    fs.writeFileSync(path.resolve(distPath, 'template.spa.html'), baseTemplate, 'utf-8');
  } catch (spaErr) {
    console.warn("Could not save template.spa.html:", spaErr);
  }
  
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  let fbApp;
  let db: any = null;

  if (fs.existsSync(configPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    fbApp = initializeApp(firebaseConfig, 'prerender-generator');
    try {
      setLogLevel('silent');
    } catch {}
    db = getFirestore(fbApp, firebaseConfig.firestoreDatabaseId);
  } else {
    console.warn("firebase-applet-config.json not found. Prerendering with static URLs only.");
  }

  // We will compile a list of all pages to render
  interface PageToPrerender {
    urlPath: string;
    filePath: string;
    routeType: string;
    initialData?: any;
    fullListings?: any[];
    title: string;
    description: string;
    ogImage: string;
  }

  const pagesToPrerender: PageToPrerender[] = [];
  let relatedListingCandidates: any[] = [];

  // 1. Prepare Static Pages
  for (const url of staticUrls) {
    let title = "Halal Ottawa - Halal Places in Ottawa";
    let description = "Discover verified Halal restaurants, cafes, mosques, grocery stores, schools, and Muslim organizations in Ottawa. Stay connected with community updates and local news.";
    let ogImage = "https://www.halalottawa.ca/default-og.jpg";

    const catMeta = getCategoryPageMeta(url);
    if (catMeta.isValid) {
      title = catMeta.title;
      description = catMeta.description;
      ogImage = "https://www.halalottawa.ca/default-og.jpg";
    } else if (url === "/news") {
      title = "Halal Ottawa News - Ottawa's Muslim Community Hub";
      description = "Stay up to date with the latest stories, local community announcements, mosque updates, and community news from Ottawa's Muslim community.";
      ogImage = "https://www.halalottawa.ca/default-og.jpg";
    } else if (url === "/faq") {
      title = "FAQ | Halal Ottawa";
      description = "Got questions about the Halal Ottawa platform? Check out our compiled list of FAQs.";
    } else if (url === "/terms") {
      title = "Terms of Service | Halal Ottawa";
      description = "Read the legal terms of use and service agreements for using the Halal Ottawa website.";
    } else if (url === "/privacy-policy") {
      title = "Privacy Policy | Halal Ottawa";
      description = "Learn how your personal details, submissions, and metrics are secured and managed on Halal Ottawa.";
    } else if (url === "/tools/qibla" || url === "/qibla") {
      title = "Ottawa Qibla Direction - Halal Ottawa";
      description = "Find the Qibla direction online accurately using your device compass and location in Ottawa.";
    } else if (url === "/saved") {
      title = "Saved Places & Articles | Halal Ottawa";
      description = "View your saved halal places, restaurants, mosques, and news articles on Halal Ottawa.";
    } else if (url === "/login") {
      title = "Sign In / Register | Halal Ottawa";
      description = "Sign in to Halal Ottawa to save your favorite halal spots, manage listings, and contribute.";
    } else if (url === "/listings/add") {
      title = "Add a Listing | Halal Ottawa";
      description = "Submit and recommend a halal restaurant, mosque, butcher, or business to Halal Ottawa.";
    } else if (url === "/author/youssef-agrebi") {
      title = "Youssef Agrebi - Editor & Journalist | Halal Ottawa";
      description = "Read all verified Ottawa Muslim community announcements, news, and investigative reports published by Youssef Agrebi on Halal Ottawa.";
    }

    const relativeFilePath = url === "/" ? "index.html" : `${url.substring(1)}/index.html`;
    const staticRouteTypeMap: Record<string, string> = {
      "/": "home",
      "/faq": "faq",
      "/terms": "terms",
      "/privacy-policy": "privacy-policy",
      "/tools/qibla": "qibla",
      "/author/youssef-agrebi": "author"
    };
    const resolvedRouteType = staticRouteTypeMap[url] || "static";
    const resolvedInitialData = ["faq", "terms", "privacy-policy", "qibla"].includes(resolvedRouteType)
      ? { page: resolvedRouteType }
      : undefined;

    pagesToPrerender.push({
      urlPath: url,
      filePath: path.join(distPath, relativeFilePath),
      routeType: resolvedRouteType,
      initialData: resolvedInitialData,
      title,
      description,
      ogImage
    });
  }

  // 2. Fetch and Prepare Dynamic Pages (Listings, News)
  if (db) {
    try {
      console.log("Fetching dynamic contents from Firestore...");

      const parseTime = (val: any): number => {
        if (!val) return 0;
        if (typeof val === 'number') return val;
        if (typeof val.toDate === 'function') return val.toDate().getTime();
        if (typeof val.seconds === 'number') return val.seconds * 1000;
        const d = new Date(val);
        return isNaN(d.getTime()) ? 0 : d.getTime();
      };

      let rawListings: any[] = [];
      let allNewsData: any[] = [];
      let settingsData: any = {};
      let categoryIntros: Record<string, string> = {};

      try {
        const qListingsAll = query(collection(db, 'listings'), where('isApproved', '==', true));
        const qNewsAll = query(collection(db, 'news'), where('isApproved', '==', true));
        const settingsDocRef = doc(db, 'settings', 'general');
        const categoryIntrosDocRef = doc(db, 'settings', 'categoryIntros');

        const [listingsSnap, newsSnap, settingsSnap, categoryIntrosSnap] = await Promise.all([
          getDocs(qListingsAll),
          getDocs(qNewsAll),
          getDoc(settingsDocRef).catch(() => null),
          getDoc(categoryIntrosDocRef).catch(() => null),
        ]);
        settingsData = settingsSnap && settingsSnap.exists() ? settingsSnap.data() : {};
        categoryIntros = categoryIntrosSnap && categoryIntrosSnap.exists() && typeof categoryIntrosSnap.data()?.intros === 'object'
          ? (categoryIntrosSnap.data()?.intros || {})
          : {};
        rawListings = listingsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        allNewsData = newsSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      } catch (fetchErr) {
        if (!isFirestoreQuotaError(fetchErr)) {
          console.error('Error fetching home page pre-fetch data:', fetchErr);
        }
        rawListings = getFallbackListings();
        allNewsData = getFallbackNews();
        settingsData = {};
        categoryIntros = {};
      }

      rawListings = rawListings.filter((d: any) => !isListingClosedOrDeleted(d));
      allNewsData = allNewsData.filter((n: any) => n && n.deleted !== true && n.status !== 'deleted');
      allNewsData = allNewsData.sort(
        (a, b) => parseTime(b.publishDate || b.createdAt) - parseTime(a.publishDate || a.createdAt)
      );

      let listingsData = rawListings
        .map((d: any) => ({
          id: d.id,
          name: d.name || '',
          slug: d.slug || d.id,
          category: d.category || 'restaurants',
          coverImage: d.coverImage || (d.photos && d.photos[0]) || '',
          photos: d.photos ? d.photos.slice(0, 1) : [],
          averageRating: d.averageRating || 0,
          reviewCount: d.reviewCount || 0,
          address: d.address ? d.address.split(',')[0] : 'Ottawa, ON',
          isFeatured: !!d.isFeatured,
          description: getExcerpt(d.description, 160),
          createdAt: d.createdAt || null,
        }))
        .sort((a, b) => parseTime(b.createdAt) - parseTime(a.createdAt))
        .slice(0, 8);

      const homeNewsData = allNewsData.slice(0, 6).map((item) => ({
        id: item.id,
        title: item.title || '',
        slug: item.slug || item.id,
        excerpt: getExcerpt(item.excerpt || item.content, 160),
        coverImage: item.coverImage || '',
        publishDate: item.publishDate || item.createdAt || null,
        author: item.author || 'Youssef Agrebi',
        createdAt: item.createdAt || null,
      }));

      // Listing count per main category, shown on the homepage category tiles.
      const homeCategoryCounts: Record<string, number> = {};
      for (const name of ['Restaurants', 'Mosques', 'Organizations', 'Grocery', 'Clothing', 'Schools', 'Butchers']) {
        const target = name.toLowerCase();
        homeCategoryCounts[target] = rawListings.filter((d: any) => {
          const cats = Array.isArray(d.category) ? d.category : [d.category];
          return cats.some((c: any) => String(c || '').toLowerCase().trim() === target);
        }).length;
      }

      const homePage = pagesToPrerender.find((p) => p.urlPath === '/');
      if (homePage) {
        homePage.initialData = {
          listings: listingsData,
          totalCount: rawListings.length,
          categoryCounts: homeCategoryCounts,
          news: homeNewsData,
          settings: settingsData,
          timestamp: Date.now(),
        };
      }

      const authorPage = pagesToPrerender.find((p) => p.urlPath === '/author/youssef-agrebi');
      if (authorPage) {
        const authorArticles = allNewsData.filter(
          (a: any) => !a.author || a.author.toLowerCase().includes('youssef')
        );
        authorPage.routeType = 'author';
        authorPage.initialData = {
          name: 'Youssef Agrebi',
          articles: authorArticles,
        };
      }

      const newsListPage = pagesToPrerender.find((p) => p.urlPath === '/news');
      if (newsListPage) {
        newsListPage.routeType = 'news_list';
        newsListPage.initialData = {
          news: allNewsData,
          timestamp: Date.now(),
        };
      }

      allNewsData.forEach((data) => {
        const title = `${data.title} | Halal Ottawa`;
        const description = (data.excerpt || data.content)
          ? getExcerpt(data.excerpt || data.content, 160)
          : 'Read latest updates and news regarding the Ottawa halal and Muslim community.';
        const ogImage = getAbsoluteUrl(data.coverImage || '');
        const canonicalSegment = data.slug || data.id;

        if (canonicalSegment) {
          pagesToPrerender.push({
            urlPath: `/news/${canonicalSegment}`,
            filePath: path.join(distPath, 'news', canonicalSegment, 'index.html'),
            routeType: 'news',
            initialData: data,
            title,
            description,
            ogImage,
          });
        }
      });

      const parseListingTime = parseTime;
      const dedupedListingsMap = new Map<string, any>();
      rawListings.forEach((data) => {
        const item = { ...data, id: data.id };
        const idPath = String(data.slug || data.id).trim();
        let categoryPath = 'listings';
        if (Array.isArray(data.category) && data.category.length > 0) {
          categoryPath = normalizeCategoryToSlug(data.category[0]);
        } else if (typeof data.category === 'string') {
          categoryPath = normalizeCategoryToSlug(data.category);
        }
        const canonicalKey = `/${categoryPath}/${idPath}`.toLowerCase();
        const existing = dedupedListingsMap.get(canonicalKey);
        const itemTime = Math.max(parseListingTime(data.updatedAt), parseListingTime(data.createdAt));
        const existingTime = existing
          ? Math.max(parseListingTime(existing.updatedAt), parseListingTime(existing.createdAt))
          : -1;
        if (!existing || itemTime >= existingTime) {
          dedupedListingsMap.set(canonicalKey, item);
        }
      });

      const allApprovedListings = Array.from(dedupedListingsMap.values());
      relatedListingCandidates = allApprovedListings;

      allApprovedListings.forEach((data) => {
        const idPath = data.slug || data.id;
        
        let categoryPath = 'listings';
        if (Array.isArray(data.category) && data.category.length > 0) {
          categoryPath = normalizeCategoryToSlug(data.category[0]);
        } else if (typeof data.category === 'string') {
          categoryPath = normalizeCategoryToSlug(data.category);
        }

        const url = `/${categoryPath}/${idPath}`;
        const title = `${data.name} - Halal Ottawa`;
        const description = data.description ? truncateDescription(data.description) : "Discover verified halal details, reviews, and address info.";
        const photoCandidate = (Array.isArray(data.photos) ? data.photos.find((p: any) => typeof p === 'string' && p.trim() !== '') : null) || data.photo || data.coverImage || data.image || "";
        const ogImage = getAbsoluteUrl(photoCandidate);

        pagesToPrerender.push({
          urlPath: url,
          filePath: path.join(distPath, categoryPath, idPath, "index.html"),
          routeType: "listing",
          initialData: data,
          title,
          description,
          ogImage
        });
      });

      const categoryMapSSG: Record<string, string> = {
        restaurants: 'Restaurants',
        mosques: 'Mosques',
        organizations: 'Organizations',
        grocery: 'Grocery',
        clothing: 'Clothing',
        schools: 'Schools',
        butchers: 'Butchers'
      };

      const computePrerenderFilterCounts = (listingsPool: any[]) => {
        const nCounts: Record<string, number> = {
          orleans: 0,
          kanata: 0,
          barrhaven: 0,
          downtown: 0,
        };
        const tCounts: Record<string, number> = {};
        for (const item of LISTING_TYPES) tCounts[item] = 0;
        const cCounts: Record<string, number> = {};
        for (const item of CUISINES) cCounts[item] = 0;

        for (const l of listingsPool) {
          const cats = Array.isArray(l.category) ? l.category : (l.category ? [l.category] : []);
          const isRestaurant = cats.some((cat: any) => String(cat).toLowerCase() === 'restaurants');
          if (isRestaurant) {
            const computedNeighborhood = getNeighborhoodFromAddress(l.address || '', l.suburb || '');
            if (computedNeighborhood && nCounts[computedNeighborhood] !== undefined) {
              nCounts[computedNeighborhood]++;
            }
          }
          const types = Array.isArray(l.types) ? l.types : (l.types ? [l.types] : []);
          for (const item of LISTING_TYPES) {
            if (types.includes(item as any) || cats.includes(item as any)) {
              tCounts[item] = (tCounts[item] || 0) + 1;
            }
          }
          const cuisines = Array.isArray(l.cuisine) ? l.cuisine : (l.cuisine ? [l.cuisine] : []);
          for (const item of CUISINES) {
            if (cuisines.includes(item as any) || cats.includes(item as any)) {
              cCounts[item] = (cCounts[item] || 0) + 1;
            }
          }
        }
        return { neighborhoods: nCounts, types: tCounts, cuisines: cCounts };
      };
      const prerenderRestaurantFilterCounts = computePrerenderFilterCounts(allApprovedListings);
      const SSR_PAGE_SIZE = 18;

      for (const [slug, catName] of Object.entries(categoryMapSSG)) {
        const catPage = pagesToPrerender.find(p => p.urlPath === `/${slug}`);
        if (catPage) {
          const filtered = allApprovedListings
            .filter((l: any) => {
              if (!l.category) return false;
              const catArray = Array.isArray(l.category) ? l.category : [l.category];
              return catArray.some((c: any) => String(c).toLowerCase().trim() === catName.toLowerCase().trim());
            })
            .sort((a, b) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));

          const firstPage = filtered.slice(0, SSR_PAGE_SIZE);
          catPage.routeType = 'category';
          catPage.fullListings = filtered;
          catPage.initialData = {
            listings: firstPage,
            totalCount: filtered.length,
            page: 1,
            pageSize: SSR_PAGE_SIZE,
            isPartial: filtered.length > firstPage.length,
            categoryPath: `/${slug}`,
            ...(slug === 'restaurants' ? { filterCounts: prerenderRestaurantFilterCounts } : {}),
            introText: String(categoryIntros[`/${slug}`] || '').trim(),
            timestamp: Date.now()
          };
        }
      }

      const listingsAllPage = pagesToPrerender.find(p => p.urlPath === '/listings');
      if (listingsAllPage) {
        const sortedAll = [...allApprovedListings].sort((a: any, b: any) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));
        const firstPageAll = sortedAll.slice(0, SSR_PAGE_SIZE);
        listingsAllPage.routeType = 'category';
        listingsAllPage.fullListings = sortedAll;
        listingsAllPage.initialData = {
          listings: firstPageAll,
          totalCount: sortedAll.length,
          page: 1,
          pageSize: SSR_PAGE_SIZE,
          isPartial: sortedAll.length > firstPageAll.length,
          categoryPath: '/listings',
          introText: String(categoryIntros['/listings'] || '').trim(),
          timestamp: Date.now()
        };
      }

      const locationsSSG = ['orleans', 'kanata', 'barrhaven', 'downtown'];
      for (const loc of locationsSSG) {
        const locPage = pagesToPrerender.find(p => p.urlPath === `/restaurants/${loc}`);
        if (locPage) {
          const filtered = allApprovedListings
            .filter((l: any) => {
              const catArray = Array.isArray(l.category) ? l.category : (l.category ? [l.category] : []);
              const isRestaurant = catArray.some((c: any) => String(c).toLowerCase().trim() === 'restaurants');
              if (!isRestaurant) return false;
              const neighborhood = getNeighborhoodFromAddress(l.address || '', l.suburb || '');
              return neighborhood === loc;
            })
            .sort((a, b) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));

          const firstPageLoc = filtered.slice(0, SSR_PAGE_SIZE);
          locPage.routeType = 'location';
          locPage.fullListings = filtered;
          locPage.initialData = {
            listings: firstPageLoc,
            totalCount: filtered.length,
            page: 1,
            pageSize: SSR_PAGE_SIZE,
            isPartial: filtered.length > firstPageLoc.length,
            categoryPath: `/restaurants/${loc}`,
            filterCounts: prerenderRestaurantFilterCounts,
            introText: String(categoryIntros[`/restaurants/${loc}`] || '').trim(),
            timestamp: Date.now()
          };
        }
      }

      // Restaurant Subcategories (Food Types and Cuisines) SSG
      const normalizeCompare = (val: any): string =>
        String(val || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/&/g, '').replace(/\s+/g, ' ');

      for (const sub of RESTAURANT_SUBCATEGORIES) {
        const subPage = pagesToPrerender.find(p => p.urlPath === `/restaurants/${sub}`);
        if (subPage) {
          const cleanSub = normalizeCompare(sub.replace(/-/g, ' '));
          const filtered = allApprovedListings
            .filter((l: any) => {
              const catArray = Array.isArray(l.category) ? l.category : (l.category ? [l.category] : []);
              const isRestaurant = catArray.some((c: any) => {
                const norm = normalizeCompare(c);
                return norm === 'restaurants' || norm === 'bakery' || norm === 'cafe' || norm === 'dessert';
              });
              if (!isRestaurant) return false;
              const typesArray = Array.isArray(l.types) ? l.types : (l.types ? [l.types] : []);
              const cuisinesArray = Array.isArray(l.cuisine) ? l.cuisine : (l.cuisine ? [l.cuisine] : []);

              const matchItem = (val: any) => {
                const norm = normalizeCompare(val);
                return norm === cleanSub || norm === sub || (cleanSub === 'sandwiches' && norm === 'sandwiches subs') || (cleanSub === 'smoothies' && norm === 'juice smoothies');
              };

              return catArray.some(matchItem) || typesArray.some(matchItem) || cuisinesArray.some(matchItem);
            })
            .sort((a, b) => parseListingTime(b.createdAt) - parseListingTime(a.createdAt));

          const firstPageSub = filtered.slice(0, SSR_PAGE_SIZE);
          subPage.routeType = 'category';
          subPage.fullListings = filtered;
          subPage.initialData = {
            listings: firstPageSub,
            totalCount: filtered.length,
            page: 1,
            pageSize: SSR_PAGE_SIZE,
            isPartial: filtered.length > firstPageSub.length,
            categoryPath: `/restaurants/${sub}`,
            filterCounts: prerenderRestaurantFilterCounts,
            introText: String(categoryIntros[`/restaurants/${sub}`] || '').trim(),
            timestamp: Date.now()
          };
        }
      }

      console.log(`Successfully fetched and prepared ${pagesToPrerender.length} pages for Static Site Generation.`);
    } catch (e) {
      console.error("Error details while preparing dynamic pages:", e);
    }
  }

  const excludedPrerenderPaths = new Set<string>();
  try {
    const redirectsPath = path.resolve(process.cwd(), 'redirects.json');
    if (fs.existsSync(redirectsPath)) {
      const parsed = JSON.parse(fs.readFileSync(redirectsPath, 'utf-8'));
      if (parsed?.redirects && typeof parsed.redirects === 'object') {
        for (const k of Object.keys(parsed.redirects)) {
          excludedPrerenderPaths.add(String(k || '').trim().toLowerCase().replace(/\/+$/, '') || '/');
        }
      }
      if (Array.isArray(parsed?.gone)) {
        for (const g of parsed.gone) {
          excludedPrerenderPaths.add(String(g || '').trim().toLowerCase().replace(/\/+$/, '') || '/');
        }
      }
    }
  } catch {}

  // 3. Render HTML and Write to Filesystem
  let renderCount = 0;
  for (const page of pagesToPrerender) {
    try {
      const normalizedUrlPath = String(page.urlPath || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
      const categoryListingCount =
        Array.isArray(page.fullListings)
          ? page.fullListings.length
          : typeof page.initialData?.totalCount === 'number'
          ? page.initialData.totalCount
          : Array.isArray(page.initialData?.listings)
          ? page.initialData.listings.length
          : 0;
      const isThinCategoryOrLocation =
        (page.routeType === 'category' || page.routeType === 'location') &&
        categoryListingCount < 3;

      // Do not write static 200 OK files for thin (< 3 listings) or redirected/gone pages
      if (isThinCategoryOrLocation || excludedPrerenderPaths.has(normalizedUrlPath)) {
        if (fs.existsSync(page.filePath)) {
          try { fs.unlinkSync(page.filePath); } catch {}
        }
        continue;
      }

      let html = baseTemplate;
      
      // Strip existing OG, Twitter and canonical tags to prevent duplicates and ensure fresh values are injected
      html = html.replace(/<meta\s+property=["']og:[^"']+["']\s+content=["'][^"']*["']\s*\/?>/gi, '');
      html = html.replace(/<meta\s+name=["']twitter:[^"']+["']\s+content=["'][^"']*["']\s*\/?>/gi, '');
      html = html.replace(/<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/gi, '');

      // Inject standard SEO Tags with safe HTML escaping
      html = html.replace(/<title>.*?<\/title>/gi, `<title>${escapeHtmlText(page.title)}</title>`);
      html = html.replace(/<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/gi, `<meta name="description" content="${escapeHtmlAttr(page.description)}" />`);
      
      const ogType = page.routeType === 'news' ? 'article' : 'website';

      let resolvedCanonicalPath = page.urlPath;
      if (page.initialData) {
        if (page.routeType === 'listing') {
          const cat = Array.isArray(page.initialData.category) && page.initialData.category.length > 0
            ? page.initialData.category[0]
            : typeof page.initialData.category === 'string' ? page.initialData.category : 'listings';
          const formattedCategory = normalizeCategoryToSlug(cat);
          resolvedCanonicalPath = `/${formattedCategory}/${page.initialData.slug || page.initialData.id}`;
        } else if (page.routeType === 'news') {
          resolvedCanonicalPath = `/news/${page.initialData.slug || page.initialData.id}`;
        }
      }

      const canonicalPageUrl = getCanonicalUrl(resolvedCanonicalPath);

      let extraTags = `
    <meta property="og:site_name" content="Halal Ottawa" />
    <meta property="og:title" content="${escapeHtmlAttr(page.title)}" />
    <meta property="og:description" content="${escapeHtmlAttr(page.description)}" />
    <meta property="og:image" content="${escapeHtmlAttr(page.ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:url" content="${escapeHtmlAttr(canonicalPageUrl)}" data-ssr-canonical />
    <meta property="og:type" content="${ogType}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtmlAttr(page.title)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(page.description)}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(page.ogImage)}" />
    <link rel="canonical" href="${escapeHtmlAttr(canonicalPageUrl)}" data-ssr-canonical />
      `;

      const isSubcategoryThin =
        (page.routeType === 'category' || page.routeType === 'location') &&
        categoryListingCount < 3;

      if (isSubcategoryThin) {
        extraTags += `\n    <meta name="robots" content="noindex, follow" />`;
      } else if (["/saved", "/login", "/listings/add"].includes(page.urlPath)) {
        extraTags += `\n    <meta name="robots" content="noindex, nofollow" />`;
      } else {
        extraTags += `\n    <meta name="robots" content="index, follow" />`;
      }

      // Dynamic LCP image preloads
      if (page.routeType === "home" || page.urlPath === "/") {
        const heroPath = page.initialData?.settings?.heroImageUrl || GLOBAL_HERO_IMAGE_PATH;
        const heroHref = getImageUrl(heroPath, 750);
        const heroSrcSet = getImageSrcSet(heroPath, HERO_IMAGE_WIDTHS);
        extraTags += `\n    <link rel="preload" as="image" fetchpriority="high" href="${escapeHtmlAttr(heroHref)}" imagesrcset="${escapeHtmlAttr(heroSrcSet)}" imagesizes="${escapeHtmlAttr(HERO_IMAGE_SIZES)}" />`;
      } else if (page.routeType === "listing" && page.initialData) {
        // Preload listing's cover photo
        const hasPhoto = page.initialData.photos && page.initialData.photos.length > 0 && page.initialData.photos[0] && page.initialData.photos[0].trim() !== '';
        const photoUrl = hasPhoto ? page.initialData.photos[0] : "/ottawa-sunset.webp";
        const coverPreloadUrl = getPrerenderOptimizedImageUrl(photoUrl, 1920, 600);
        if (coverPreloadUrl) {
          extraTags += `\n    <link rel="preload" as="image" href="${escapeHtmlAttr(coverPreloadUrl)}" fetchpriority="high" />`;
        }
      } else if (page.routeType === "news" && page.initialData?.coverImage) {
        const coverPreloadUrl = getPrerenderOptimizedImageUrl(page.initialData.coverImage, 800, 256);
        if (coverPreloadUrl) {
          extraTags += `\n    <link rel="preload" as="image" href="${escapeHtmlAttr(coverPreloadUrl)}" fetchpriority="high" />`;
        }
      }

      if (page.urlPath === "/" || page.routeType === "home") {
        for (const schema of buildHomeStructuredData(page.description)) {
          extraTags += `\n    <script type="application/ld+json" data-ssr-schema="true">${serializeJsonLd(schema)}</script>`;
        }
      } else if (!["/saved", "/login", "/listings/add"].includes(page.urlPath) && !isSubcategoryThin) {
        let schemasToEmit: Record<string, any>[] = [];
        const pathSegments = page.urlPath.split('/').filter(Boolean);

        if (page.routeType === 'listing' && page.initialData) {
          schemasToEmit = buildListingStructuredData(page.initialData, {
            description: page.description,
            ogImage: page.ogImage,
          });
        } else if (page.routeType === 'news' && page.initialData) {
          schemasToEmit = buildNewsArticleStructuredData(page.initialData, {
            description: page.description,
            ogImage: page.ogImage,
          });
        } else if (page.routeType === 'news_list') {
          schemasToEmit = buildNewsListStructuredData({
            title: page.title,
            description: page.description,
            articles: page.initialData?.news || [],
          });
        } else if (page.routeType === 'author') {
          schemasToEmit = buildAuthorStructuredData({
            title: page.title,
            description: page.description,
            authorName: page.initialData?.name || 'Youssef Agrebi',
          });
        } else if (page.routeType === 'category' || page.routeType === 'location') {
          const { categoryLabel, isRestaurantSubcategory } = resolveCategoryLabelFromPath(page.urlPath);

          schemasToEmit = buildCategoryStructuredData({
            urlPath: page.urlPath,
            title: page.title,
            description: page.description,
            categoryLabel,
            isRestaurantSubcategory,
            listings: page.fullListings || page.initialData?.listings || [],
          });
        } else if (['faq', 'privacy-policy', 'terms', 'qibla'].includes(page.routeType)) {
          const labelMap: Record<string, string> = {
            faq: 'FAQ',
            'privacy-policy': 'Privacy Policy',
            terms: 'Terms of Service',
            qibla: 'Qibla Direction',
          };
          schemasToEmit = buildStaticPageStructuredData({
            urlPath: page.urlPath,
            title: page.title,
            description: page.description,
            breadcrumbName: labelMap[page.routeType] || page.title,
            ...(page.routeType === 'faq' ? { faqs: FAQ_ITEMS.map((item) => ({ q: item.question, a: item.answer })) } : {}),
          });
        }

        for (const schema of schemasToEmit) {
          extraTags += `\n    <script type="application/ld+json" data-ssr-schema="true">${serializeJsonLd(schema)}</script>`;
        }
      }

      if (page.initialData) {
        extraTags += `\n    <script>window.__INITIAL_ROUTE_TYPE__ = ${JSON.stringify(page.routeType)}; window.__INITIAL_DATA__ = ${JSON.stringify(page.initialData).replace(/</g, '\\u003c')};</script>`;
      }

      let ssrBodyHtml = '';
      if (page.routeType === 'home' && page.initialData) {
        ssrBodyHtml = renderHomeSSRHtml(page.initialData);
      } else if (page.routeType === 'listing' && page.initialData) {
        ssrBodyHtml = renderListingDetailSSRHtml(page.initialData, selectRelatedListings(page.initialData, relatedListingCandidates, excludedPrerenderPaths));
      } else if ((page.routeType === 'category' || page.routeType === 'location') && page.initialData?.listings) {
        const catMeta = getCategoryPageMeta(page.urlPath);
        const h1 = catMeta.h1;
        const { categoryLabel: categoryName } = resolveCategoryLabelFromPath(page.urlPath);

        ssrBodyHtml = renderCategorySSRHtml({
          title: page.title,
          h1Text: h1,
          description: page.description,
          formattedCategory: catMeta.isValid ? catMeta.formattedCategory : categoryName,
          urlPath: page.urlPath,
          listings: page.fullListings || page.initialData.listings,
          introText: page.initialData.introText || '',
        });
      } else if ((page.routeType === 'author' || page.urlPath === '/author/youssef-agrebi') && page.initialData) {
        ssrBodyHtml = renderAuthorSSRHtml(page.initialData, page.initialData.articles || []);
      } else if (page.routeType === 'news' && page.initialData) {
        ssrBodyHtml = renderNewsDetailSSRHtml(page.initialData);
      } else if (page.routeType === 'news_list' || page.urlPath === '/news') {
        const articles = page.initialData?.news || [];
        ssrBodyHtml = renderNewsListSSRHtml(articles);
      } else if (page.urlPath === '/faq') {
        ssrBodyHtml = renderFAQSSRHtml();
      } else if (page.urlPath === '/privacy-policy') {
        ssrBodyHtml = renderPrivacyPolicySSRHtml();
      } else if (page.urlPath === '/terms') {
        ssrBodyHtml = renderTermsSSRHtml();
      } else if (page.urlPath === '/tools/qibla' || page.urlPath === '/qibla') {
        ssrBodyHtml = renderQiblaSSRHtml();
      } else if (page.urlPath === '/saved') {
        ssrBodyHtml = renderSavedItemsSSRHtml();
      } else if (page.urlPath === '/login') {
        ssrBodyHtml = renderLoginSSRHtml();
      } else if (page.urlPath === '/listings/add') {
        ssrBodyHtml = renderAddListingSSRHtml();
      }

      if (ssrBodyHtml) {
        html = html.replace('<div id="root"></div>', `<div id="root">${ssrBodyHtml}</div>`);
      }

      html = html.replace('</head>', `${extraTags}\n  </head>`);

      // Ensure target container exists
      ensureDirectoryExists(page.filePath);
      
      // Write to filesystem
      fs.writeFileSync(page.filePath, html, 'utf-8');
      renderCount++;
    } catch (err) {
      console.error(`Error prerendering static file for path ${page.urlPath}:`, err);
    }
  }

  console.log(`Prerendering completed! Statically compiled ${renderCount} pages and wrote to 'dist/'.`);
}

prerender().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error("Static Site Generation script crashed:", err);
  process.exit(1);
});
