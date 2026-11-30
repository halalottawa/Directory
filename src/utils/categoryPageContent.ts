/**
 * Per-category page content for the redesigned category layout:
 * short lead under the H1, "Best ..." heading above the listings,
 * guide heading for the long intro (admin "Category intros" text) below the
 * listings, and an FAQ section (also emitted as FAQPage structured data).
 *
 * A category only switches to the new layout when it has an entry here,
 * so the design can be rolled out one category at a time.
 */
export interface CategoryFaq {
  q: string;
  a: string;
}

export interface CategoryPageContent {
  lead: string;
  listHeading: string;
  guideHeading: string;
  faqSubtitle: string;
  faqs: CategoryFaq[];
}

export const CATEGORY_PAGE_CONTENT: Record<string, CategoryPageContent> = {
  '/clothing': {
    lead:
      'Where to buy Islamic clothing in Ottawa: independent stores selling abayas, hijabs, jilbabs, thobes and modest clothing for everyday wear and Eid. Addresses, hours and phone numbers are checked against each store’s Google profile.',
    listHeading: 'Best Islamic Clothing Stores in Ottawa',
    guideHeading: 'Guide to Islamic clothing stores in Ottawa',
    faqSubtitle: 'Everything you need to know about buying Islamic clothing in Ottawa',
    faqs: [
      {
        q: 'Where can I buy Islamic clothing in Ottawa?',
        a: 'Ottawa’s Islamic clothing stores are small independent boutiques spread across the city, including Hoda Fashion Store on Carling Avenue, Heba Boutique on Bank Street, Newins Boutique on Riverside Drive and Misk Boutique on Terry Fox Drive in Kanata. Each listing on this page shows the address, hours and phone number.',
      },
      {
        q: 'Where can I buy a hijab, an abaya or other modest clothing in Ottawa?',
        a: 'Most of the boutiques on this page carry hijabs, scarves and abayas for everyday wear, and some also stock occasion wear for Eid and weddings. Styles and sizes sell out quickly, so call the store before you go if you are looking for something specific.',
      },
      {
        q: 'Where can I buy a thobe or men’s Islamic clothing in Ottawa?',
        a: 'Men’s choice is smaller than women’s in Ottawa. Call the stores on this page to check whether they have thobes, jubbas or prayer caps in your size, especially in the weeks before Eid when stock moves fastest.',
      },
      {
        q: 'When is the best time to shop for Eid clothes in Ottawa?',
        a: 'Shop early in Ramadan. Boutiques bring in new stock before Eid, and popular styles and sizes are often gone by the last ten days. Many stores also extend their hours during Ramadan, so check the listing or call ahead.',
      },
      {
        q: 'How do I add my Islamic clothing store to Halal Ottawa?',
        a: 'Listing your store is free. Use the Add Listing button on this page, enter your store’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
};

export function getCategoryPageContent(path: string | undefined | null): CategoryPageContent | null {
  if (!path) return null;
  const clean = path.replace(/\/+$/, '').toLowerCase() || '/';
  return CATEGORY_PAGE_CONTENT[clean] || null;
}

/**
 * Returns "Open now · until 8:00 PM", "Closed · opens 10:00 AM" or null,
 * computed in Ottawa time from an openingHours string such as
 * "Monday: 10:00 AM - 8:00 PM, Tuesday: Closed, ...".
 * Client-side only (depends on the current time).
 */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toMinutes(t: string): number | null {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + parseInt(m[2], 10);
}

export function getOpenStatus(openingHours: string | undefined | null, now: Date = new Date()): { open: boolean; label: string } | null {
  if (!openingHours || typeof openingHours !== 'string') return null;
  const byDay: Record<string, string> = {};
  for (const part of openingHours.split(/,\s*(?=(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):)/)) {
    const m = part.match(/^(\w+day):\s*(.+)$/);
    if (m) byDay[m[1]] = m[2].trim();
  }
  if (Object.keys(byDay).length === 0) return null;

  let ottawa: Date;
  try {
    ottawa = new Date(now.toLocaleString('en-US', { timeZone: 'America/Toronto' }));
  } catch {
    ottawa = now;
  }
  const dayIdx = ottawa.getDay();
  const minutesNow = ottawa.getHours() * 60 + ottawa.getMinutes();

  const ranges = (day: string) => {
    const v = byDay[day];
    if (!v || /closed/i.test(v)) return [] as [number, number, string][];
    if (/24 hours/i.test(v)) return [[0, 24 * 60, '24 hours']] as [number, number, string][];
    return v.split('&').map((r) => {
      const [a, b] = r.split(' - ');
      const s = toMinutes(a || '');
      const e = toMinutes(b || '');
      if (s === null || e === null) return null;
      return [s, e <= s ? e + 24 * 60 : e, (b || '').trim()] as [number, number, string];
    }).filter(Boolean) as [number, number, string][];
  };

  if (byDay[DAYS[dayIdx]] && /24 hours/i.test(byDay[DAYS[dayIdx]])) return { open: true, label: 'Open 24 hours' };

  // Still open from yesterday's overnight range?
  for (const [s, e, end] of ranges(DAYS[(dayIdx + 6) % 7])) {
    if (e > 24 * 60 && minutesNow + 24 * 60 >= s && minutesNow + 24 * 60 < e) return { open: true, label: `Open now · until ${end}` };
  }
  const today = ranges(DAYS[dayIdx]);
  for (const [s, e, end] of today) {
    if (minutesNow >= s && minutesNow < e) return { open: true, label: `Open now · until ${end}` };
  }
  const laterToday = today.find(([s]) => s > minutesNow);
  if (laterToday) {
    const startText = (byDay[DAYS[dayIdx]].split('&').find((r) => toMinutes(r.split(' - ')[0] || '') === laterToday[0]) || '').split(' - ')[0].trim();
    return { open: false, label: `Closed · opens ${startText}` };
  }
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(dayIdx + i) % 7];
    const r = ranges(d);
    if (r.length) {
      const startText = (byDay[d].split('&')[0] || '').split(' - ')[0].trim();
      return { open: false, label: `Closed · opens ${i === 1 ? 'tomorrow' : d.slice(0, 3)} ${startText}` };
    }
  }
  return null;
}
