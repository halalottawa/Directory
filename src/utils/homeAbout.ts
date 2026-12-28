/**
 * "About Halal Ottawa" section shown under the homepage category tiles
 * (client and SSR) and its questions, also emitted as FAQPage structured data.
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

export const HOME_ABOUT_FAQS: { q: string; a: string }[] = [
  {
    q: 'What is Halal Ottawa?',
    a: 'An independent directory of halal restaurants, shops, mosques, schools and organizations in Ottawa and Gatineau.',
  },
  {
    q: 'How are listings checked?',
    a: 'Halal status is based on certification or on what the business itself announces, and each listing shows which one applies when we have it. Menus and suppliers can change, so please confirm with the business before you go.',
  },
  {
    q: 'How do I add my business?',
    a: 'Use the List your business button at the top of the page and enter your business details. Our team reviews every listing before it appears on Halal Ottawa.',
  },
];
