/**
 * GA4 conversion events. gtag is defined inline in index.html before the
 * library loads, so calls made early are queued in dataLayer and sent later.
 */
import { forwardGaEvent } from './siteTracking';

type EventParams = Record<string, string | number | boolean | undefined | null>;

export function trackEvent(name: string, params: EventParams = {}): void {
  try {
    if (typeof window === 'undefined') return;
    const clean: Record<string, string | number | boolean> = {};
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') clean[k] = v;
    });
    const gtag = (window as any).gtag;
    if (typeof gtag === 'function') gtag('event', name, clean);
    forwardGaEvent(name, clean);
  } catch {
    /* analytics must never break the page */
  }
}

export function listingEventParams(listing: any): EventParams {
  if (!listing) return {};
  const category = Array.isArray(listing.category) ? listing.category[0] : listing.category;
  return {
    listing_id: listing.id,
    listing_slug: listing.slug || listing.id,
    listing_name: listing.name,
    listing_category: category,
    listing_suburb: listing.suburb,
  };
}
