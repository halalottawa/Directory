import assert from 'node:assert/strict';
import test from 'node:test';
import { getPaginatedCanonicalUrl } from '../src/utils/url';

const restaurants = 'https://www.halalottawa.ca/restaurants';

test('preserves a validated page number in the canonical URL', () => {
  assert.equal(getPaginatedCanonicalUrl('/restaurants', 2), restaurants + '?page=2');
  assert.equal(getPaginatedCanonicalUrl(restaurants, 3), restaurants + '?page=3');
});

test('page 1 and non-pagination parameters collapse to the base URL', () => {
  assert.equal(getPaginatedCanonicalUrl('/Restaurants/?page=1', 1), restaurants);
  assert.equal(getPaginatedCanonicalUrl('/restaurants?search=shawarma&page=2'), restaurants);
});

test('rejects invalid pagination numbers and keeps the canonical host', () => {
  for (const page of [0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, NaN]) {
    assert.equal(getPaginatedCanonicalUrl('http://halalottawa.ca/restaurants/', page), restaurants);
  }
});
