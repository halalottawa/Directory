/**
 * First-party interaction tracking for the admin analytics page.
 * Events are queued and sent in small batches to /api/track (sendBeacon on page hide),
 * so a visit costs one or two requests. No personal data is sent: only the event type,
 * the page type, the listing slug and a coarse traffic source for the session.
 */

type Ev = { t: string; p?: string; s?: string; path?: string; v?: string; q?: string; n?: number; a?: string; sec?: number; hrs?: boolean; u?: 1 };

const queue: Ev[] = [];
let timer: number | null = null;
let started = false;
const ss = (() => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
})();
const sget = (k: string) => {
  try {
    return ss?.getItem(k) || null;
  } catch {
    return null;
  }
};
const sset = (k: string, v: string) => {
  try {
    ss?.setItem(k, v);
  } catch {}
};

const LISTING_CATS = ['restaurants', 'mosques', 'organizations', 'grocery', 'clothing', 'schools', 'butchers', 'listings'];
const RESERVED_SECOND = new Set(['add', 'edit']);

export function isAdminPath(path: string): boolean {
  return /^\/(admin|dashboard|login|register|profile|settings|saved|news\/add|news\/edit|listings\/add|listings\/edit)/.test(path);
}

/** Page type for a pathname. Restaurant sub-pages (cuisines/foods/areas) count as "subcategory". */
export function pageType(path: string): string {
  const p = (path || '/').replace(/\/+$/, '') || '/';
  if (p === '/') return 'home';
  const parts = p.split('/').filter(Boolean);
  if (parts[0] === 'listings') return parts.length === 1 ? 'search' : 'listing';
  if (parts[0] === 'news') return parts.length === 1 ? 'news_index' : 'news';
  if (LISTING_CATS.includes(parts[0])) {
    if (parts.length === 1) return 'category';
    if (parts[0] !== 'restaurants') return 'listing';
    return (window as any).__HO_CURRENT_LISTING__ === parts[1] ? 'listing' : 'subcategory';
  }
  if (parts[0] === 'tools') return 'tools';
  if (parts[0] === 'go') return 'shortlink';
  return parts[0].slice(0, 20);
}

function currentListingSlug(): string | undefined {
  const parts = location.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (parts.length === 2 && LISTING_CATS.includes(parts[0]) && !RESERVED_SECOND.has(parts[1])) {
    if ((window as any).__HO_CURRENT_LISTING__ === parts[1]) return parts[1];
  }
  return (window as any).__HO_CURRENT_LISTING__ || undefined;
}

function sessionSource(): string {
  const qs = new URLSearchParams(location.search);
  const utm = (qs.get('utm_source') || '').toLowerCase();
  const ref = (document.referrer || '').toLowerCase();
  const host = (() => {
    try {
      return ref ? new URL(ref).hostname : '';
    } catch {
      return '';
    }
  })();
  const s = utm || host;
  if (location.pathname.startsWith('/go/')) return 'shortlink';
  if (!s) return 'direct';
  if (host.endsWith('halalottawa.ca')) return 'internal';
  const map: [RegExp, string][] = [
    [/chatgpt|openai/, 'chatgpt'],
    [/perplexity/, 'perplexity'],
    [/gemini\.google|bard\.google/, 'gemini'],
    [/copilot|bing\.com\/chat/, 'copilot'],
    [/claude\.ai/, 'claude'],
    [/google\./, 'google'],
    [/bing\./, 'bing'],
    [/duckduckgo/, 'duckduckgo'],
    [/yahoo/, 'yahoo'],
    [/facebook|fb\.|m\.facebook/, 'facebook'],
    [/instagram/, 'instagram'],
    [/whatsapp|wa\.me/, 'whatsapp'],
    [/t\.co|twitter|x\.com/, 'x'],
    [/linkedin/, 'linkedin'],
    [/tiktok/, 'tiktok'],
    [/reddit/, 'reddit'],
    [/zabihah/, 'zabihah'],
    [/ottawahalal/, 'ottawahalal'],
  ];
  for (const [re, name] of map) if (re.test(s)) return name;
  return 'other_referral';
}

function ctx() {
  return { src: sget('ho_src') || 'direct', entry: sget('ho_entry') || 'other' };
}

function flush(useBeacon = false) {
  if (timer) {
    window.clearTimeout(timer);
    timer = null;
  }
  if (!queue.length) return;
  const events = queue.splice(0, 40);
  const body = JSON.stringify({ ctx: ctx(), events });
  try {
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon('/api/track', new Blob([body], { type: 'text/plain' }));
    } else {
      fetch('/api/track', { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true }).catch(() => {});
    }
  } catch {}
  if (queue.length) flush(useBeacon);
}

export function track(t: string, data: Omit<Ev, 't'> = {}) {
  try {
    if (typeof window === 'undefined') return;
    if (isAdminPath(location.pathname)) return;
    if (/bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) return;
    const ev: Ev = { t, p: pageType(location.pathname), ...data };
    if (!ev.s && ['phone', 'directions', 'website', 'email', 'social', 'order', 'menu', 'share', 'save', 'photo', 'review'].includes(t)) {
      ev.s = currentListingSlug();
    }
    if (['phone', 'directions', 'website', 'email', 'social', 'order', 'menu'].includes(t)) {
      // first contact with this listing in this visit: counts once in contact rates
      if (ev.s && !sget('ho_contacted_' + ev.s)) ev.u = 1;
      queue.push(ev);
      markStage('contact', t);
      sset('ho_contacted_' + (ev.s || ''), '1');
    } else {
      queue.push(ev);
    }
    if (queue.length >= 20) flush();
    else if (!timer) timer = window.setTimeout(() => flush(), 4000);
  } catch {}
}

function markStage(stage: 'browse' | 'listing' | 'contact', action?: string) {
  const k = 'ho_stage_' + stage;
  if (sget(k)) return;
  sset(k, '1');
  queue.push({ t: 'stage', v: stage, a: action });
}

/** Map GA4 event names already used by the site to first-party event types. */
const GA_MAP: Record<string, string> = {
  call_click: 'phone',
  get_directions: 'directions',
  website_click: 'website',
  share: 'share',
  save_item: 'save',
  review_submit: 'review',
  map_view: 'map',
  near_me: 'nearme',
  show_more_listings: 'more',
  listing_submit: 'add_request',
};
export function forwardGaEvent(name: string, params: Record<string, any>) {
  const t = GA_MAP[name];
  if (!t) return;
  const slug = params?.listing_slug ? String(params.listing_slug) : undefined;
  track(t, { s: slug, ...(t === 'directions' || t === 'phone' || t === 'website' ? { v: params?.source ? String(params.source) : undefined } : {}) });
}

// ---------- listing page engagement + "where viewers went next" ----------
let listingOpen: { slug: string; cat: string; at: number; hrs: boolean } | null = null;
let hoursObserver: IntersectionObserver | null = null;

function closeListing() {
  if (!listingOpen) return;
  const sec = Math.round((Date.now() - listingOpen.at) / 1000);
  queue.push({ t: 'engage', p: 'listing', s: listingOpen.slug, sec, hrs: listingOpen.hrs });
  sset('ho_last_listing', JSON.stringify({ slug: listingOpen.slug, cat: listingOpen.cat }));
  listingOpen = null;
  hoursObserver?.disconnect();
  hoursObserver = null;
}

/** Called by ListingDetail once the listing is loaded. */
export function trackListingView(slug: string, category: string) {
  if (!slug) return;
  (window as any).__HO_CURRENT_LISTING__ = slug;
  if (listingOpen?.slug === slug) return;
  closeListing();
  listingOpen = { slug, cat: category || '', at: Date.now(), hrs: false };
  track('view', { s: slug, p: 'listing' });
  markStage('listing');
  window.setTimeout(() => {
    try {
      const els = Array.from(document.querySelectorAll('[data-ho-hours]'));
      if (!els.length || !('IntersectionObserver' in window)) return;
      hoursObserver = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting) && listingOpen) {
          listingOpen.hrs = true;
          hoursObserver?.disconnect();
        }
      });
      els.forEach((el) => hoursObserver?.observe(el));
    } catch {}
  }, 1200);
}

function recordNext(newPath: string) {
  const raw = sget('ho_last_listing');
  if (!raw) return;
  try {
    ss?.removeItem('ho_last_listing');
  } catch {}
  try {
    const last = JSON.parse(raw);
    if (sget('ho_contacted_' + last.slug)) return;
    const parts = newPath.replace(/\/+$/, '').split('/').filter(Boolean);
    let dest = 'other_page';
    if (parts.length === 2 && LISTING_CATS.includes(parts[0])) {
      dest = parts[0] === String(last.cat || '').toLowerCase() ? 'same_category_listing' : 'other_listing';
    } else if (parts.length === 1 && LISTING_CATS.includes(parts[0])) dest = 'category';
    else if (parts.length === 2 && parts[0] === 'restaurants') dest = 'category';
    else if (!parts.length) dest = 'home';
    else if (parts[0] === 'listings') dest = 'search';
    queue.push({ t: 'next', s: last.slug, v: dest });
  } catch {}
}

// ---------- page views, scroll, delegated clicks ----------
let lastPath = '';
let maxScroll = 0;
let scrollSent = false;

export function trackPageView(path: string) {
  if (typeof window === 'undefined' || path === lastPath) return;
  if (isAdminPath(path)) {
    lastPath = path;
    return;
  }
  if (lastPath) closeListing();
  if (!/^\/(restaurants|mosques|organizations|grocery|clothing|schools|butchers|listings)\/[^/]+$/.test(path)) {
    (window as any).__HO_CURRENT_LISTING__ = undefined;
  }
  recordNext(path);
  lastPath = path;
  maxScroll = 0;
  scrollSent = false;
  // Short delay so a listing page has loaded and can be told apart from a restaurant sub-page.
  window.setTimeout(() => {
    const type = pageType(path);
    track('pv', { path, p: type });
    if (['category', 'subcategory', 'search'].includes(type)) markStage('browse');
  }, 1500);
}

function onScroll() {
  if (scrollSent) return;
  const h = document.documentElement;
  const ratio = (window.scrollY + window.innerHeight) / Math.max(1, h.scrollHeight);
  if (ratio > maxScroll) maxScroll = ratio;
  if (maxScroll >= 0.75 && h.scrollHeight > window.innerHeight * 1.3) {
    scrollSent = true;
    track('scroll75', { path: location.pathname });
  }
}

const SOCIAL_RE = /(instagram\.com|facebook\.com|fb\.com|tiktok\.com|twitter\.com|x\.com|youtube\.com|snapchat\.com|linkedin\.com|wa\.me|whatsapp\.com|t\.me)/i;
const ORDER_RE = /(ubereats\.com|doordash\.com|skipthedishes\.com|grubhub|fantuan|ritual\.co|toasttab\.com|order\.online|clover\.com\/online|menufy|chownow)/i;

function onClick(e: MouseEvent) {
  try {
    const el = (e.target as Element)?.closest?.('a,button,summary,[data-track]') as HTMLElement | null;
    if (!el) return;
    const explicit = el.getAttribute('data-track');
    if (explicit) {
      track(explicit, { s: el.getAttribute('data-track-slug') || undefined, v: el.getAttribute('data-track-value') || undefined });
      return;
    }
    if (el.tagName === 'SUMMARY') {
      if (!(el.parentElement as HTMLDetailsElement)?.open) track('faq', { v: (el.textContent || '').slice(0, 40) });
      return;
    }
    if (el.tagName !== 'A') return;
    const href = el.getAttribute('href') || '';
    if (!href) return;
    if (href.startsWith('mailto:')) return track('email');
    if (href.startsWith('tel:') || /google\.[a-z.]+\/maps|maps\.apple|maps\.google/.test(href)) return; // already tracked via GA events
    if (/^https?:/i.test(href)) {
      let host = '';
      try {
        host = new URL(href).hostname.replace(/^www\./, '');
      } catch {}
      if (host.endsWith('halalottawa.ca')) return;
      if (ORDER_RE.test(href)) return track('order', { v: host.split('.')[0] });
      if (/\.pdf(\?|$)/i.test(href) || /menu/i.test(el.textContent || '')) return track('menu');
      if (SOCIAL_RE.test(href)) return track('social', { v: host.split('.')[0] });
      return;
    }
    // internal links
    const path = href.split('?')[0].split('#')[0];
    if (/^\/(listings\/add|add-listing)/.test(path) || /list your business/i.test(el.textContent || '')) return track('list_business');
    const m = path.match(/^\/(restaurants|mosques|organizations|grocery|clothing|schools|butchers)\/([^/]+)$/);
    const here = pageType(location.pathname);
    if (m && ['home', 'category', 'subcategory', 'search', 'news', 'listing'].includes(here) && m[2] !== currentListingSlug()) {
      track('card', { s: m[2], path: location.pathname });
    }
  } catch {}
}

export function initSiteTracking() {
  if (started || typeof window === 'undefined') return;
  started = true;
  try {
    if (!isAdminPath(location.pathname) && !sget('ho_src')) {
      const src = sessionSource();
      if (src !== 'internal') {
        sset('ho_src', src);
        sset('ho_entry', pageType(location.pathname));
        queue.push({ t: 'session', p: pageType(location.pathname), path: location.pathname });
      } else {
        sset('ho_src', 'direct');
        sset('ho_entry', pageType(location.pathname));
      }
    }
  } catch {}
  document.addEventListener('click', onClick, { capture: true, passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  const hide = () => {
    closeListing();
    flush(true);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hide();
  });
  window.addEventListener('pagehide', hide);
}
