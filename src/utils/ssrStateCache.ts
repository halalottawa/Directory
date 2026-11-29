import { Listing } from '../types';
import { deduplicateListingsByCanonicalUrl } from './url';

export interface SSREmbeddedEntry {
  listings: Listing[];
  totalCount: number;
  page: number;
  isPartial: boolean;
  filterCounts?: {
    neighborhoods: Record<string, number>;
    types: Record<string, number>;
    cuisines: Record<string, number>;
  };
  introText?: string;
}

const embeddedByPath = new Map<string, SSREmbeddedEntry>();
let allEmbeddedPool: Listing[] = [];

function normalizePathKey(rawPath: string): string {
  const clean = String(rawPath || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!clean || clean === '/') return '/';
  return clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

export function saveSSREmbeddedData(rawPath: string, data: Partial<SSREmbeddedEntry> | null | undefined): void {
  if (!data || !Array.isArray(data.listings) || data.listings.length === 0) return;
  const key = normalizePathKey(rawPath);
  const listings = data.listings as Listing[];
  embeddedByPath.set(key, {
    listings,
    totalCount: typeof data.totalCount === 'number' ? data.totalCount : listings.length,
    page: typeof data.page === 'number' ? data.page : 1,
    isPartial: Boolean(data.isPartial),
    filterCounts: data.filterCounts,
    introText: typeof data.introText === 'string' ? data.introText : '',
  });
  allEmbeddedPool = deduplicateListingsByCanonicalUrl([...allEmbeddedPool, ...listings]);
}

export function getSSREmbeddedForPath(rawPath: string): SSREmbeddedEntry | null {
  return embeddedByPath.get(normalizePathKey(rawPath)) || null;
}

export function getSSREmbeddedMatchingListings(predicate: (listing: Listing) => boolean): Listing[] {
  if (allEmbeddedPool.length === 0) return [];
  return deduplicateListingsByCanonicalUrl(allEmbeddedPool.filter(predicate));
}

export function resetSSREmbeddedCacheForTests(): void {
  embeddedByPath.clear();
  allEmbeddedPool = [];
}
