import { useEffect, useState } from 'react';
import { getApiUrl } from './platform';
import { MIN_INDEXABLE_RESTAURANT_SUBPAGE_LISTINGS } from '../constants';

type Counts = Record<string, number>;

let cached: Counts | null = null;
let failed = false;
let inflight: Promise<Counts | null> | null = null;

function load(): Promise<Counts | null> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch(getApiUrl('/api/restaurant-subpage-counts'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.counts) cached = d.counts as Counts;
        else failed = true;
        return cached;
      })
      .catch(() => {
        failed = true;
        return null;
      });
  }
  return inflight;
}

/** Slug used for /restaurants/{slug} subpages, e.g. "Middle Eastern" -> "middle-eastern". */
export const toRestaurantSubpageSlug = (v: string): string =>
  String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/&/g, '').replace(/\s+/g, '-');

/**
 * Returns a predicate telling whether a restaurant subpage (area, food style or cuisine) has enough
 * listings to be indexed and linked. Until counts load, nothing is shown; if loading fails, everything is.
 */
export function useRestaurantSubpageFilter(): (name: string) => boolean {
  const [counts, setCounts] = useState<Counts | null>(cached);
  const [loadFailed, setLoadFailed] = useState(failed);
  useEffect(() => {
    if (cached) return;
    let alive = true;
    load().then((c) => {
      if (!alive) return;
      setCounts(c);
      setLoadFailed(!c);
    });
    return () => {
      alive = false;
    };
  }, []);
  return (name: string) => {
    if (loadFailed) return true;
    if (!counts) return false;
    return (counts[toRestaurantSubpageSlug(name)] || 0) >= MIN_INDEXABLE_RESTAURANT_SUBPAGE_LISTINGS;
  };
}
