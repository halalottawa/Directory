/**
 * Homepage FAQ section content (client and SSR): intro paragraphs and the
 * questions, also emitted as FAQPage structured data.
 */
export type HomeAboutPart = string | { text: string; href: string };

export const HOME_ABOUT_HEADING = 'About Halal Ottawa';

export const HOME_ABOUT_PARAGRAPHS: HomeAboutPart[][] = [
  [
    'Halal Ottawa is a directory of halal places in Ottawa and Gatineau. Browse ',
    { text: 'halal restaurants', href: '/restaurants' },
    ', ',
    { text: 'butchers', href: '/butchers' },
    ', ',
    { text: 'grocery stores', href: '/grocery' },
    ', ',
    { text: 'mosques', href: '/mosques' },
    ', ',
    { text: 'Islamic schools', href: '/schools' },
    ' and ',
    { text: 'clothing stores', href: '/clothing' },
    ', each with its address, opening hours and phone number.',
  ],
  [
    'We only list places that serve halal food with no pork and no alcohol. Halal status is based on certification or on what the business itself announces, so please confirm with the business before you go.',
  ],
];

export interface HomeFaq {
  q: string;
  /** Plain-text answer (also used for FAQPage structured data). */
  a: string;
  /** Optional rich version of the answer with links, shown on the page. */
  parts?: HomeAboutPart[];
}

export const HOME_ABOUT_FAQS: HomeFaq[] = [
  {
    q: 'What is Halal Ottawa?',
    a: 'Halal Ottawa is an independent directory of halal places in Ottawa and Gatineau. You can browse halal restaurants, butchers, grocery stores, mosques, Islamic schools and clothing stores, each with its address, opening hours and phone number.',
    parts: [
      'Halal Ottawa is an independent directory of halal places in Ottawa and Gatineau. You can browse ',
      { text: 'halal restaurants', href: '/restaurants' },
      ', ',
      { text: 'butchers', href: '/butchers' },
      ', ',
      { text: 'grocery stores', href: '/grocery' },
      ', ',
      { text: 'mosques', href: '/mosques' },
      ', ',
      { text: 'Islamic schools', href: '/schools' },
      ' and ',
      { text: 'clothing stores', href: '/clothing' },
      ', each with its address, opening hours and phone number.',
    ],
  },
  {
    q: 'How are listings checked?',
    a: 'We only list places that serve halal food with no pork and no alcohol. Halal status is based on certification or on what the business itself announces, and each listing shows which one applies when we have it. Menus and suppliers can change, so please confirm with the business before you go.',
  },
  {
    q: 'How do I add my business?',
    a: 'Use the List your business button at the top of the page and enter your business details. Our team reviews every listing before it appears on Halal Ottawa.',
  },
];

/** Older homepage questions, shown after HOME_ABOUT_FAQS. */
export const HOME_MORE_FAQS: { q: string; a: string }[] = [
  {
    q: 'How is halal status represented on listings?',
    a: 'Listings are submitted by business owners and community members and reviewed by our moderators using available information such as community reporting, certification details where provided, and direct business details. Because menus, suppliers, and ownership can change, visitors are encouraged to confirm specific halal practices directly with the business.',
  },
  {
    q: 'How can I browse by category or neighbourhood?',
    a: 'You can use the category icons or top navigation to browse Ottawa halal restaurants, mosques, grocery stores, butchers, clothing stores, Islamic schools, and Muslim organizations. Within the Restaurants directory and footer, you can also browse neighbourhood pages for Orléans, Kanata, Barrhaven, and Downtown Ottawa, or use the search bar to look up a specific place.',
  },
  {
    q: 'How is listing information updated?',
    a: 'Registered users can submit new listings from their account, and business owners or community members can report outdated details or request updates by emailing info@halalottawa.ca. All submitted listings and updates are reviewed by moderators before appearing in the public directory.',
  },
  {
    q: 'Is it free to list my business?',
    a: 'Yes! Basic listings are completely free. We also offer premium features to stand out and attract more customers, which you can explore in your dashboard.',
  },
  {
    q: 'How are listings approved?',
    a: 'Our community moderators review all submitted listings within 24-48 hours. They verify the information to ensure quality standards our community expects.',
  },
];

/** Every question in the homepage FAQ section, in display order. */
export const HOME_ALL_FAQS: HomeFaq[] = [...HOME_ABOUT_FAQS, ...HOME_MORE_FAQS];
