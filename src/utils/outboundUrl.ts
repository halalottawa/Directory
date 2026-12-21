/**
 * Adds UTM tags to a listing's own website link so owners can see Halal Ottawa
 * as the source of their visits in their analytics. Social profiles and links
 * that already carry utm_source are left unchanged.
 */
const SKIP_HOSTS = /(^|\.)(facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com|linkedin\.com|wa\.me|whatsapp\.com|google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl)$/i;

export function normalizeWebsiteUrl(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function withListingUtm(raw: string, listingSlug?: string): string {
  const href = normalizeWebsiteUrl(raw);
  if (!href) return href;
  try {
    const url = new URL(href);
    if (SKIP_HOSTS.test(url.hostname) || url.searchParams.has('utm_source')) return href;
    url.searchParams.set('utm_source', 'halalottawa');
    url.searchParams.set('utm_medium', 'referral');
    url.searchParams.set('utm_campaign', 'directory_listing');
    if (listingSlug) url.searchParams.set('utm_content', listingSlug);
    return url.toString();
  } catch {
    return href;
  }
}
