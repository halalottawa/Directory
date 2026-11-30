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
  /** Optional paragraphs shown under the Browse by Location / Food Style / Cuisine headings. */
  browseTexts?: { location?: string[]; foodStyle?: string[]; cuisine?: string[] };
}

export const CATEGORY_PAGE_CONTENT: Record<string, CategoryPageContent> = {
  '/clothing': {
    lead:
      'Find Islamic clothing in Ottawa at local stores selling abayas, hijabs, jilbabs, thobes and modest clothing for everyday wear and Eid.',
    listHeading: 'Best Islamic Clothing Stores in Ottawa',
    guideHeading: '',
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
  '/mosques': {
    lead:
      'Find a mosque in Ottawa near you, from large Islamic centres with daily prayers and Jumu’ah to small musallas in your neighbourhood.',
    listHeading: 'Mosques and Islamic Centres in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about mosques in Ottawa',
    faqs: [
      {
        q: 'How many mosques are there in Ottawa?',
        a: 'Halal Ottawa lists more than 20 mosques, musallas and Islamic centres across Ottawa, from large centres such as the Ottawa Muslim Association on Northwestern Avenue and the South Nepean Muslim Community (SNMC) on Woodroffe Avenue to small neighbourhood prayer spaces.',
      },
      {
        q: 'Where can I pray Jumu’ah in Ottawa?',
        a: 'Most of the larger mosques on this page hold Jumu’ah every Friday, and several run more than one session to fit everyone. Times change with the seasons, so check the mosque’s website or social media for this week’s khutbah times before you go.',
      },
      {
        q: 'Which mosques are in Barrhaven, Kanata and Orléans?',
        a: 'In Barrhaven, there is the Barrhaven Islamic Centre and SNMC on Woodroffe Avenue. In the west end, there is the Kanata Muslim Association and the Stittsville Muslim Association. In the east end, Masjid Bilal on Innes Road, Jamia Islamia on St. Joseph Boulevard and the Islamic Society of Gloucester serve Orléans and Gloucester. Downtown, the Centretown Mosque is on Kent Street.',
      },
      {
        q: 'Do mosques in Ottawa have prayer space for women?',
        a: 'Most of the larger mosques have a separate prayer area and entrance for women. Smaller musallas and workplace prayer rooms may have limited space or none, so contact the mosque before you go if you are not sure.',
      },
      {
        q: 'Where can I find prayer times for Ottawa mosques?',
        a: 'Each mosque sets its own iqamah times and publishes them on its website, app or social media, so the times can differ by a few minutes from one mosque to another. If you are praying on your own, you can use our Qibla direction tool to find the direction of prayer from anywhere in Ottawa.',
      },
      {
        q: 'How do I add a mosque or musalla to Halal Ottawa?',
        a: 'Adding a mosque, musalla or Islamic centre is free. Use the Add Listing button on this page, enter the details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/schools': {
    lead:
      'Compare Islamic schools in Ottawa, from full-time private schools that teach the Ontario curriculum with Islamic studies to weekend Quran, hifz and Arabic programs.',
    listHeading: 'Best Islamic Schools in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about Islamic schools in Ottawa',
    faqs: [
      {
        q: 'How many Islamic schools are there in Ottawa?',
        a: 'Halal Ottawa lists more than 15 Islamic schools and learning programs in Ottawa. They include full-time private schools from kindergarten to grade 12, weekend and evening madrasas run by local mosques, and Quran memorization (hifz) programs.',
      },
      {
        q: 'What is the difference between a full-time Islamic school and a weekend Islamic school?',
        a: 'A full-time Islamic school replaces regular school: it teaches the Ontario curriculum every weekday, with Islamic studies, Quran and Arabic added to the timetable. A weekend or evening Islamic school runs alongside public school, usually for a few hours on Saturdays, Sundays or weeknights, and focuses on Quran, Arabic and Islamic studies.',
      },
      {
        q: 'Is there a French Islamic school in Ottawa?',
        a: 'Yes. École Ibn Batouta teaches the Ontario curriculum in French from junior kindergarten to grade 12, with Islamic studies and a Quran memorization program.',
      },
      {
        q: 'How do I choose the best Islamic school in Ottawa for my child?',
        a: 'Visit the schools you are considering and ask about the grades they offer, class sizes, how many hours a week go to Quran, Arabic and Islamic studies, tuition and transport. For high school, check that the school is inspected by the Ontario Ministry of Education, so your child’s credits count towards the Ontario Secondary School Diploma (OSSD).',
      },
      {
        q: 'When should I apply to an Islamic school in Ottawa?',
        a: 'Apply as early as you can. Full-time Islamic schools in Ottawa often have waiting lists, and many open registration for September in the winter or early spring. Weekend programs usually register in late summer, before the school year starts.',
      },
      {
        q: 'How do I add an Islamic school to Halal Ottawa?',
        a: 'Adding a school or learning program is free. Use the Add Listing button on this page, enter the school’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/grocery': {
    lead:
      'Find halal grocery stores in Ottawa, from Arabic and Middle Eastern markets to North African, Somali, Afghan and South Asian grocers, most with a halal meat counter.',
    listHeading: 'Best Halal Grocery Stores in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal grocery stores in Ottawa',
    faqs: [
      {
        q: 'Where can I find a halal grocery store in Ottawa?',
        a: 'Halal grocery stores are spread across Ottawa, with the most on Merivale Road in Nepean, on Bank Street near South Keys, on McArthur Avenue in Vanier, on Mann Avenue in Sandy Hill and on Montréal Road. Across the river, Gatineau has several more along Boulevard Saint-Joseph and Boulevard Gréber.',
      },
      {
        q: 'Where can I find a Middle Eastern or Arabic grocery store in Ottawa?',
        a: 'Most halal grocery stores in Ottawa are Middle Eastern, Lebanese, Syrian or North African. They carry tahini, za’atar, olives, pickles, labneh, bulgur, fresh pita and Middle Eastern sweets, along with halal meat and chicken.',
      },
      {
        q: 'Is there an African grocery store in Ottawa?',
        a: 'Yes. Somali and East African grocers are grouped on Mann Avenue in Sandy Hill, and Moroccan and Algerian grocers in Ottawa and Gatineau stock couscous, harissa, msemen and North African sweets.',
      },
      {
        q: 'Do halal grocery stores in Ottawa sell halal meat?',
        a: 'Most of them have a halal butcher counter with fresh chicken, beef, lamb and goat, and many will cut to order. For dedicated meat shops, see our Butchers page.',
      },
      {
        q: 'Are halal grocery stores in Ottawa open on Sundays?',
        a: 'Almost all of them are open seven days a week, although some close earlier on Sundays. Each listing shows the store’s current opening hours and phone number.',
      },
      {
        q: 'How do I add my halal grocery store to Halal Ottawa?',
        a: 'Listing your store is free. Use the Add Listing button on this page, enter your store’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/butchers': {
    lead:
      'Find halal butchers in Ottawa for fresh halal beef, lamb, goat and chicken, from dedicated meat shops to grocery stores with a full halal meat counter.',
    listHeading: 'Best Halal Butchers in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal butchers and halal meat in Ottawa',
    faqs: [
      {
        q: 'Where can I buy halal meat in Ottawa?',
        a: 'Halal butchers and meat shops are spread across Ottawa, with the most in Nepean, along Bank Street around South Keys, in Vanier and in Orléans. Gatineau also has several Moroccan and Algerian boucheries on Boulevard Saint-Joseph and Boulevard Gréber.',
      },
      {
        q: 'Where can I buy halal steak in Ottawa?',
        a: 'Many halal butchers in Ottawa cut steaks to order, such as ribeye, striploin and T-bone. Call ahead if you want a specific thickness or a larger cut, since steak stock is smaller than ground beef and stewing meat.',
      },
      {
        q: 'Can I buy halal burgers and ground beef in Ottawa?',
        a: 'Yes. Halal butchers sell fresh ground beef and lamb, and many also make their own burger patties, kofta mix and marinated meats for the grill.',
      },
      {
        q: 'Do halal butchers in Ottawa deliver?',
        a: 'Some do, and many take orders by phone so your meat is cut and ready for pickup. Call the shop to ask about delivery areas and minimum orders.',
      },
      {
        q: 'How do I order a lamb for Eid al-Adha or an aqiqah in Ottawa?',
        a: 'Call a halal butcher a few weeks before Eid to reserve a whole or half lamb or goat, tell them how you want it cut, and confirm the pickup day. Orders often fill up before Eid al-Adha, so book early.',
      },
      {
        q: 'Is all halal meat in Ottawa hand-slaughtered (zabiha)?',
        a: 'Not always. Some suppliers use hand slaughter and others use mechanical slaughter with a blessing. If it matters to you, ask the butcher which supplier they use and how the meat is certified.',
      },
      {
        q: 'How do I add my halal butcher shop to Halal Ottawa?',
        a: 'Listing your shop is free. Use the Add Listing button on this page, enter your shop’s details, and our team reviews it before it appears in the directory.',
      },
    ],
  },
  '/restaurants': {
    lead:
      'Find the best halal restaurants in Ottawa, from shawarma counters and Lebanese grills to Turkish, Afghan, Pakistani and Chinese kitchens in every part of the city.',
    listHeading: 'Best Halal Restaurants in Ottawa',
    guideHeading: '',
    faqSubtitle: 'Everything you need to know about halal food and halal restaurants in Ottawa',
    browseTexts: {
      location: [
        'Downtown has the most halal restaurants in Ottawa, from quick bites in the ByWard Market and on Rideau Street to student spots in Sandy Hill and sit-down dining in Centretown. Outside the core, Bank Street, Montréal Road and Merivale Road are long halal food strips, Kanata is strong for Turkish food, Orléans for Lebanese family restaurants, and Barrhaven for bakeries and breakfast.',
      ],
      foodStyle: [
        'Beyond shawarma, Ottawa has dozens of halal burger, fried chicken and pizza places, plus bakeries and cafés for breakfast, brunch and desserts. Many stay open past midnight, some until 3 a.m. on weekends, and shawarma wraps, falafel and manakish are the best value for a cheap meal. For a special occasion, Turkish, Lebanese, Afghan and mandi restaurants offer family platters and set menus.',
      ],
      cuisine: [
        'Middle Eastern food leads halal dining in Ottawa, with Lebanese and Syrian shawarma, charcoal grills and mezze, and Yemeni mandi served on large sharing platters. Turkish kebabs and pide, Afghan and Persian kabobs with rice, Pakistani and Indian biryani and karahi, and North African tagine are also easy to find, while halal Chinese, Mexican and Italian food is rarer.',
      ],
    },
    faqs: [
      {
        q: 'What are the best halal restaurants in Ottawa?',
        a: 'The best halal restaurant depends on what you feel like eating. Ottawa is strongest for shawarma, Lebanese grills, Turkish kebabs and Afghan kabobs, with good options for burgers, fried chicken, pizza and South Asian food too. Use the cuisine and area pages on this page to narrow the list down, then check each listing’s hours and menu.',
      },
      {
        q: 'Are all the restaurants on Halal Ottawa fully halal?',
        a: 'Yes. Every restaurant on this page serves only halal meat and chicken, with no pork and no alcohol on the menu. Restaurants that only offer a few halal options while serving pork or alcohol are not listed.',
      },
      {
        q: 'Where can I find halal food in downtown Ottawa?',
        a: 'Downtown has the most halal restaurants in the city, with more than 40 spread across the ByWard Market, Rideau Street, Sandy Hill, Centretown and Preston Street. See the Downtown page for the full list.',
      },
      {
        q: 'Which halal restaurants in Ottawa are open late?',
        a: 'Many shawarma, burger and pizza places stay open until 11 p.m. or later, and some serve until 3 a.m. or later on weekends. Each listing shows the restaurant’s opening hours, so check before you go.',
      },
      {
        q: 'Is there halal Chinese food in Ottawa?',
        a: 'Yes, but the choice is small, because pork, lard and cooking wine are standard in many Chinese kitchens. Ottawa has a Uyghur restaurant serving hand-pulled noodles and lamb skewers, plus a few places with halal wok dishes and Indo-Chinese food. See the Chinese page for the current list.',
      },
      {
        q: 'Where can I find halal Indian or Pakistani food in Ottawa?',
        a: 'Halal Pakistani and Indian restaurants in Ottawa serve biryani, karahi, nihari, tandoori and kabobs, and several Afghan restaurants offer similar rice and kabob dishes. See the Pakistani, Indian and Afghan pages for the full lists.',
      },
      {
        q: 'Can I order halal food for delivery in Ottawa?',
        a: 'Yes. Most halal restaurants in Ottawa deliver through the main delivery apps, and many also take phone orders for pickup. Check the restaurant’s listing for its phone number and website.',
      },
      {
        q: 'How do I add a halal restaurant to Halal Ottawa?',
        a: 'Adding a fully halal restaurant is free. Use the Add Listing button on this page, enter the restaurant’s details, and our team reviews it before it appears in the directory.',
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

const toMillis = (v: any): number => {
  if (!v) return 0;
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : 0;
  }
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === 'function') return v.toMillis();
  const secs = v.seconds ?? v._seconds;
  return typeof secs === 'number' ? secs * 1000 : 0;
};

/** Most recent date any listing in the list was verified or updated, or null. */
export function getListingsLastUpdated(listings: any[] | undefined | null): Date | null {
  let max = 0;
  for (const l of listings || []) {
    if (!l) continue;
    max = Math.max(max, toMillis(l.contactVerifiedAt), toMillis(l.contentUpdatedAt), toMillis(l.updatedAt));
  }
  // Ignore future or missing dates.
  if (!max || max > Date.now() + 86400000) return null;
  return new Date(max);
}

/** "Updated November 2026" label for a category page. */
export function formatUpdatedLabel(date: Date | null): string {
  if (!date) return '';
  return `Updated ${date.toLocaleDateString('en-CA', { month: 'long', year: 'numeric', timeZone: 'America/Toronto' })}`;
}

/** Short subtitles for Browse sections on pages without their own browse texts. */
export const BROWSE_DEFAULT_TEXTS = {
  location: 'Find fully halal restaurants in other parts of Ottawa.',
  foodStyle: 'Browse fully halal restaurants in Ottawa by what you want to eat.',
  cuisine: 'Browse fully halal restaurants in Ottawa by cuisine.',
};
