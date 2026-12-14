import test from 'node:test';
import assert from 'node:assert/strict';
import type { Listing } from '../src/types';
import { getListingUrl, selectRelatedListings } from '../src/utils/url';

const listing = (slug: string, overrides: Partial<Listing> = {}) => ({
  id: slug, slug, name: slug, category: ['Restaurants'], isApproved: true,
  ...overrides,
} as Listing);

test('keeps only distinct approved canonical URLs in the same category', () => {
  const own = listing('alpha');
  const keep = listing('bravo');
  const candidates = [
    own, keep, { ...keep, id: 'duplicate' }, listing('unapproved', { isApproved: false }),
    listing('different', { category: ['Grocery'] }), listing('Not canonical'),
    listing('removed', { status: 'closed' } as Partial<Listing>), listing('redirect-source'),
  ];
  assert.deepEqual(selectRelatedListings(own, candidates, new Set(['/restaurants/redirect-source'])).map(getListingUrl), ['/restaurants/bravo']);
});

test('ranks cuisine and area matches and keeps one rotating peer', () => {
  const own = listing('alpha', { cuisine: ['Turkish'], suburb: 'Kanata' });
  const closest = listing('charlie', { cuisine: ['Turkish'], suburb: 'Kanata' });
  const all = [own, listing('bravo'), closest, ...['delta', 'echo', 'foxtrot'].map(s => listing(s, { cuisine: ['Turkish'] }))];
  const result = selectRelatedListings(own, all);
  assert.equal(result.length, 4);
  assert.equal(result[0].slug, 'charlie');
  assert.ok(result.some(l => l.slug === 'bravo'));
  assert.deepEqual(selectRelatedListings(own, all.slice().reverse()), result);
});

test('links to every eligible entry within a category', () => {
  const all = Array.from({ length: 12 }, (_, n) => listing('item-' + n, { reviewCount: n }));
  const destinations = new Set(all.flatMap(item => selectRelatedListings(item, all).map(getListingUrl)));
  assert.deepEqual(destinations, new Set(all.map(getListingUrl)));
});
