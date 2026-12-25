// Content for the About and Contact pages, shared by the React pages and the server-rendered HTML.
export interface InfoPageSection {
  heading: string;
  /** Trusted static HTML written in this file. */
  html: string;
}

export interface InfoPageContent {
  key: 'about' | 'contact';
  path: string;
  breadcrumb: string;
  h1: string;
  metaTitle: string;
  description: string;
  lead: string;
  icon: 'info' | 'mail';
  sections: InfoPageSection[];
}

const LINK = 'text-[#e90b35] font-semibold hover:underline';
const EMAIL = `<a class="${LINK}" href="mailto:info@halalottawa.ca">info@halalottawa.ca</a>`;

export const ABOUT_PAGE: InfoPageContent = {
  key: 'about',
  path: '/about',
  breadcrumb: 'About Us',
  h1: 'About Halal Ottawa',
  metaTitle: 'About Us | Halal Ottawa',
  description:
    'Halal Ottawa is a community directory of halal restaurants, grocery stores and butchers, plus mosques, Islamic schools and Muslim organizations in Ottawa and Gatineau.',
  lead:
    'Halal Ottawa is a community directory of halal restaurants, grocery stores and butchers, plus mosques, Islamic schools and Muslim organizations in Ottawa and Gatineau.',
  icon: 'info',
  sections: [
    {
      heading: 'What we do',
      html: '<p>We list {count} places across 7 categories: restaurants, mosques, organizations, grocery stores, clothing stores, schools and butchers. Each listing shows the address, phone, opening hours and photos, checked against the business&#39;s Google profile or its own website.</p>',
    },
    {
      heading: 'How we verify halal',
      html: `<p>Every food business we list is halal: halal meat only, no pork, no alcohol. Before listing a place we:</p><ol class="list-decimal pl-5 space-y-1"><li><strong>Ask the owner or manager</strong> to confirm all meat is halal and no pork or alcohol is served.</li><li><strong>Check the menu</strong> for pork and alcohol.</li><li><strong>Check the halal certificate</strong>, such as HMA or ISNA, when the business has one.</li></ol><p>Halal Ottawa is a directory, not a halal certifier. If a listed place is no longer halal, email ${EMAIL}.</p>`,
    },
    {
      heading: 'Contact',
      html: `<p>Email ${EMAIL} or see our <a class="${LINK}" href="/contact">contact page</a>.</p>`,
    },
  ],
};

export const CONTACT_PAGE: InfoPageContent = {
  key: 'contact',
  path: '/contact',
  breadcrumb: 'Contact',
  h1: 'Contact Halal Ottawa',
  metaTitle: 'Contact | Halal Ottawa',
  description:
    'Contact Halal Ottawa at info@halalottawa.ca to add or fix a listing, report a place that is not halal, or send community news.',
  lead: 'Email us at info@halalottawa.ca.',
  icon: 'mail',
  sections: [
    {
      heading: 'Email',
      html: `<p><a class="${LINK} text-lg" href="mailto:info@halalottawa.ca">info@halalottawa.ca</a></p>`,
    },
    {
      heading: 'What you can write to us about',
      html: '<ul class="list-disc pl-5 space-y-2"><li>Add your business, or fix a listing&#39;s address, phone or hours</li><li>Report a place that is not halal</li><li>Send community news or a mosque announcement</li><li>Featured listings and advertising</li></ul>',
    },
    {
      heading: 'Follow us',
      html: `<p><a class="${LINK}" href="https://www.facebook.com/halalottawa.ca/" target="_blank" rel="noopener noreferrer">Facebook</a> &middot; <a class="${LINK}" href="https://www.instagram.com/halalottawa.ca/" target="_blank" rel="noopener noreferrer">Instagram</a></p>`,
    },
  ],
};

/** Puts the live number of listings into a section's HTML ({count} placeholder). */
export function fillPlaceCount(html: string, count?: number | null): string {
  const value = typeof count === 'number' && count > 0 ? String(count) : 'more than 200';
  return html.split('{count}').join(value);
}

export const INFO_PAGES: Record<string, InfoPageContent> = {
  about: ABOUT_PAGE,
  contact: CONTACT_PAGE,
};
