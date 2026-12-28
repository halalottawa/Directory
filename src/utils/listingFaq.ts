import { getDisplayPhone } from './url';

export interface ListingFaq {
  q: string;
  a: string;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Monday to Thursday: 11:00 AM - 10:00 PM; Friday: ..." from "Monday: 11:00 AM - 10:00 PM, Tuesday: ..." */
function summarizeHours(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const byDay: Record<string, string> = {};
  for (const part of raw.split(/,\s*(?=(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):)/)) {
    const m = part.trim().match(/^(\w+day):\s*(.+)$/);
    if (m) byDay[m[1]] = m[2].trim().replace(/\s*&\s*/g, ' and ');
  }
  if (DAYS.filter((d) => byDay[d]).length < 7) return '';
  const groups: { start: string; end: string; value: string }[] = [];
  for (const d of DAYS) {
    const last = groups[groups.length - 1];
    if (last && last.value === byDay[d]) last.end = d;
    else groups.push({ start: d, end: d, value: byDay[d] });
  }
  if (groups.length === 1) return `every day, ${groups[0].value}`;
  return groups
    .map((g) => {
      const span = g.start === g.end
        ? g.start
        : DAYS.indexOf(g.end) - DAYS.indexOf(g.start) === 1
          ? `${g.start} and ${g.end}`
          : `${g.start} to ${g.end}`;
      return `${span}: ${g.value}`;
    })
    .join('; ');
}

function websiteLabel(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return raw.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
}

/** " on its website", " on Zabihah", ... from the stored claim source; "" when unknown. */
function claimWhere(source: string): string {
  const s = source.toLowerCase();
  if (s.includes('zabihah')) return ' on Zabihah';
  if (s.includes('instagram')) return ' on Instagram';
  if (s.includes('facebook')) return ' on Facebook';
  if (s.includes('uber')) return ' on Uber Eats';
  if (s.includes('google')) return ' on its Google profile';
  if (s.includes('website')) return ' on its website';
  return '';
}

function placeNoun(categories: string[]): string {
  if (categories.includes('restaurants')) return 'restaurant';
  if (categories.includes('butchers')) return 'butcher shop';
  if (categories.includes('grocery')) return 'grocery store';
  return '';
}

/**
 * Questions shown in the "Questions about <name>" block on listing pages
 * (and emitted as FAQPage structured data). Built only from data already on
 * the listing; a question is left out when its data is missing.
 */
export function getListingFaqs(listing: any): ListingFaq[] {
  if (!listing || typeof listing.name !== 'string' || !listing.name.trim()) return [];
  const name = listing.name.trim();
  const cats = (Array.isArray(listing.category) ? listing.category : [listing.category])
    .map((c: any) => String(c || '').toLowerCase());
  const faqs: ListingFaq[] = [];

  const noun = placeNoun(cats);
  if (noun) {
    const certifier = listing.halalSource === 'certified' ? String(listing.halalCertifier || '').trim() : '';
    const verifier = String(listing.halalVerifiedBy || '').trim();
    const claimSource = String(listing.claimSource || '').trim();
    let a: string;
    if (certifier) {
      a = `According to public information, ${name} is halal certified by ${certifier}.`;
    } else if (verifier) {
      a = `According to public information, ${name}’s halal status has been checked by ${verifier}.`;
    } else if (listing.claimHalal) {
      const where = claimWhere(claimSource);
      a = listing.claimHand && listing.halalSlaughter !== 'hand'
        ? `${name} states${where} that its food is halal and its meat is hand-slaughtered.`
        : `${name} states${where} that its food is halal.`;
    } else {
      a = `Based on publicly available information, ${name} is listed on Halal Ottawa as a halal ${noun}.`;
    }
    if (listing.halalSlaughter === 'hand') a += ' Its meat is listed as hand-slaughtered.';
    else if (listing.claimHand && !listing.claimHalal) a += ` ${name} also states${claimWhere(claimSource)} that its meat is hand-slaughtered.`;
    a += ` Please confirm with ${name} directly before you go, as suppliers and menus can change.`;
    faqs.push({ q: `Is ${name} halal?`, a });
  }

  const address = typeof listing.address === 'string' ? listing.address.trim() : '';
  if (address) faqs.push({ q: `Where is ${name}?`, a: `${name} is at ${address}.` });

  const hours = summarizeHours(listing.openingHours);
  if (hours) {
    faqs.push({
      q: `What are ${name}’s opening hours?`,
      a: `${hours.startsWith('every day') ? `${name} is open ${hours}` : `${name}’s hours are ${hours}`}. Hours can change on holidays, so check before you go.`,
    });
  }

  const phone = getDisplayPhone(listing.phoneNumber);
  const site = websiteLabel(listing.website);
  if (phone || site) {
    const parts: string[] = [];
    if (phone) parts.push(`call ${name} at ${phone.display}`);
    if (site) parts.push(`visit its website, ${site}`);
    const a = `You can ${parts.join(' or ')}.`;
    faqs.push({ q: `How can I contact ${name}?`, a });
  }

  return faqs;
}
