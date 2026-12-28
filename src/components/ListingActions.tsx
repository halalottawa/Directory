import React, { useEffect, useState } from 'react';
import { Navigation, Phone, Globe, Share2, FileText, ShieldCheck, Flag, Check, BadgeCheck, MessageCircle } from 'lucide-react';
import { Listing } from '../types';
import { getDisplayPhone, getListingUrl } from '../utils/url';
import { getOpenStatus, parseOpeningHours, getOttawaNow, DAY_NAMES, OpenStatus } from '../utils/openingHours';
import { trackEvent, listingEventParams } from '../utils/analytics';
import { withListingUtm } from '../utils/outboundUrl';
import { isAppWrapper } from '../utils/platform';
import { SaveButton } from './SaveButton';

/** Google Maps directions to the place (name + address helps Maps match the business). */
export function getDirectionsUrl(listing: Pick<Listing, 'name' | 'address'>): string {
  const cleanAddress = String(listing.address || '')
    .replace(/(?:Unit|Apt|Suite|#|Room)\s*[A-Za-z0-9-]+/gi, '')
    .replace(/,\s*,/g, ',')
    .replace(/^,\s*/, '')
    .trim();
  const destination = [listing.name, cleanAddress].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/** Open/closed status computed in the browser only (keeps server HTML stable), refreshed every minute. */
export function useOpenStatus(hours?: string | null): OpenStatus | null {
  const [status, setStatus] = useState<OpenStatus | null>(null);
  useEffect(() => {
    if (!hours) {
      setStatus(null);
      return;
    }
    const update = () => setStatus(getOpenStatus(hours));
    update();
    const t = window.setInterval(update, 60000);
    return () => window.clearInterval(t);
  }, [hours]);
  return status;
}

export const OpenStatusBadge: React.FC<{ hours?: string | null; className?: string }> = ({ hours, className = '' }) => {
  const status = useOpenStatus(hours);
  if (!status) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-white ${
        status.isOpen ? 'text-emerald-700' : 'text-red-700'
      } ${className}`}
    >
      <span aria-hidden="true" className={`w-2 h-2 rounded-full ${status.isOpen ? 'bg-emerald-500' : 'bg-red-500'}`} />
      {status.isOpen ? 'Open now' : 'Closed'}
    </span>
  );
};

export const HoursTable: React.FC<{ hours: string; variant?: 'card' | 'plain' }> = ({ hours, variant = 'card' }) => {
  const [today, setToday] = useState<number | null>(null);
  useEffect(() => {
    setToday(getOttawaNow().day);
  }, []);
  const week = parseOpeningHours(hours);

  if (!week) {
    return (
      <div className="space-y-3">
        {hours.split(', ').map((h, i) => (
          <div key={i} className="text-sm text-gray-700">{h}</div>
        ))}
      </div>
    );
  }

  // Monday first, as stored
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => week[d]);
  return (
    <div className={variant === 'card' ? 'space-y-1' : 'grid grid-cols-1 gap-1'}>
      {order.map((d) => {
        const row = week[d];
        const isToday = today === d;
        return (
          <div
            key={d}
            aria-current={isToday ? 'date' : undefined}
            className={`flex justify-between items-center gap-4 py-2 px-3 -mx-3 rounded-xl ${
              isToday ? 'bg-emerald-50' : ''
            }`}
          >
            <span className={`text-[13px] text-gray-900 ${isToday ? 'font-bold' : 'font-semibold'}`}>
              {DAY_NAMES[d]}
            </span>
            <span className={`text-[13px] text-right ${isToday ? 'font-bold' : 'font-semibold'} ${row.closed ? 'text-red-600' : 'text-gray-900'}`}>
              {row.text}
            </span>
          </div>
        );
      })}
    </div>
  );
};

function shareListing(listing: Listing) {
  const url = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';
  trackEvent('share', { ...listingEventParams(listing), method: typeof navigator !== 'undefined' && (navigator as any).share ? 'native' : 'copy' });
  const nav: any = typeof navigator !== 'undefined' ? navigator : null;
  if (nav?.share) {
    nav.share({ title: listing.name, url }).catch(() => {});
    return;
  }
  if (nav?.clipboard?.writeText) {
    nav.clipboard.writeText(url).then(async () => {
      const { toast } = await import('sonner');
      toast.success('Link copied');
    }).catch(() => {});
  }
}

const btn =
  'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#e90b35]';
const secondary = `${btn} bg-white border border-gray-200 text-gray-900 hover:border-gray-300 hover:bg-gray-50`;

export const ListingActionRow: React.FC<{ listing: Listing }> = ({ listing }) => {
  const phone = getDisplayPhone(listing.phoneNumber);
  const menu = listing.plan === 'premium' ? listing.menuPdfUrl || listing.menuUrl : undefined;
  const params = listingEventParams(listing);

  return (
    <div className="flex flex-wrap gap-2">
      {listing.address && (
        <a
          href={getDirectionsUrl(listing)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('get_directions', params)}
          className={`${btn} bg-[#e90b35] hover:bg-[#c4082c] text-white`}
        >
          <Navigation className="w-4 h-4" aria-hidden="true" />
          Directions
        </a>
      )}
      {phone && (
        <a href={phone.telHref} onClick={() => trackEvent('call_click', params)} className={secondary}>
          <Phone className="w-4 h-4" aria-hidden="true" />
          Call
        </a>
      )}
      {listing.website && (
        <a
          href={withListingUtm(listing.website, listing.slug || listing.id)}
          target="_blank"
          rel="nofollow noopener noreferrer"
          onClick={() => trackEvent('website_click', params)}
          className={secondary}
        >
          <Globe className="w-4 h-4" aria-hidden="true" />
          Website
        </a>
      )}
      {menu && (
        <a href={/^https?:\/\//.test(menu) ? menu : `https://${menu}`} target="_blank" rel="nofollow noopener noreferrer" className={secondary}>
          <FileText className="w-4 h-4" aria-hidden="true" />
          Menu
        </a>
      )}
      <SaveButton id={listing.id} type="listing" variant="action" />
      <button type="button" onClick={() => shareListing(listing)} className={secondary}>
        <Share2 className="w-4 h-4" aria-hidden="true" />
        Share
      </button>
    </div>
  );
};

const tile = 'flex flex-col items-center gap-2 group';
const tileIcon =
  'w-12 h-12 bg-white rounded-2xl shadow-sm border border-gray-100 flex items-center justify-center text-[#e90b35] group-active:scale-95 transition-all';
const tileLabel = 'text-[10px] font-bold text-gray-500 uppercase';

/** Icon tiles under the title on phones and tablets: Directions, Call, Website, Save, Share. */
export const ListingActionTiles: React.FC<{ listing: Listing }> = ({ listing }) => {
  const phone = getDisplayPhone(listing.phoneNumber);
  const params = listingEventParams(listing);
  return (
    <div className="flex lg:hidden flex-wrap justify-center gap-6 sm:gap-8">
      {listing.address && (
        <a href={getDirectionsUrl(listing)} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('get_directions', params)} className={tile}>
          <span className={tileIcon}><Navigation className="w-5 h-5" aria-hidden="true" /></span>
          <span className={tileLabel}>Directions</span>
        </a>
      )}
      {phone && (
        <a href={phone.telHref} onClick={() => trackEvent('call_click', params)} className={tile}>
          <span className={tileIcon}><Phone className="w-5 h-5" aria-hidden="true" /></span>
          <span className={tileLabel}>Call</span>
        </a>
      )}
      {listing.website && (
        <a href={withListingUtm(listing.website, listing.slug || listing.id)} target="_blank" rel="nofollow noopener noreferrer" onClick={() => trackEvent('website_click', params)} className={tile}>
          <span className={tileIcon}><Globe className="w-5 h-5" aria-hidden="true" /></span>
          <span className={tileLabel}>Website</span>
        </a>
      )}
      <SaveButton id={listing.id} type="listing" variant="tile" />
      <button type="button" onClick={() => shareListing(listing)} className={tile}>
        <span className={tileIcon}><Share2 className="w-5 h-5" aria-hidden="true" /></span>
        <span className={tileLabel}>Share</span>
      </button>
    </div>
  );
};

/** Bottom bar on phones: Directions + Call (or Website when there is no phone). */
export const MobileActionBar: React.FC<{ listing: Listing }> = ({ listing }) => {
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isAppWrapper()), []);
  const phone = getDisplayPhone(listing.phoneNumber);
  const params = listingEventParams(listing);
  if (!listing.address && !phone && !listing.website) return null;

  const second = phone ? (
    <a href={phone.telHref} onClick={() => trackEvent('call_click', params)} className={`${btn} flex-1 bg-gray-900 hover:bg-black text-white`}>
      <Phone className="w-4 h-4" aria-hidden="true" />
      Call
    </a>
  ) : listing.website ? (
    <a
      href={withListingUtm(listing.website, listing.slug || listing.id)}
      target="_blank"
      rel="nofollow noopener noreferrer"
      onClick={() => trackEvent('website_click', params)}
      className={`${btn} flex-1 bg-gray-900 hover:bg-black text-white`}
    >
      <Globe className="w-4 h-4" aria-hidden="true" />
      Website
    </a>
  ) : null;

  return (
    <div
      className={`lg:hidden fixed left-0 right-0 z-[105] bg-white/95 backdrop-blur border-t border-gray-200 px-4 pt-3 shadow-[0_-6px_16px_rgba(17,24,39,0.06)] ${
        inApp ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] pb-3' : 'bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]'
      }`}
    >
      <div className="flex gap-3 max-w-xl mx-auto">
        {listing.address && (
          <a
            href={getDirectionsUrl(listing)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('get_directions', params)}
            className={`${btn} flex-1 bg-[#e90b35] hover:bg-[#c4082c] text-white`}
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            Directions
          </a>
        )}
        {second}
      </div>
    </div>
  );
};

const HALAL_CATEGORIES = ['restaurants', 'butchers', 'grocery'];

function formatDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' });
}

/** Halal badges: the certifying body (only when officially certified) and the slaughter method (only when confirmed). */
export const HalalBadges: React.FC<{ listing: Listing }> = ({ listing }) => {
  const cats = (Array.isArray(listing.category) ? listing.category : [listing.category]).map((c) => String(c || '').toLowerCase());
  if (!cats.some((c) => HALAL_CATEGORIES.includes(c))) return null;
  const certifier = listing.halalSource === 'certified' ? (listing.halalCertifier || '').trim() : '';
  const slaughter = listing.halalSlaughter === 'hand' ? 'Hand-slaughtered' : listing.halalSlaughter === 'machine' ? 'Machine-slaughtered' : '';
  const verifier = (listing.halalVerifiedBy || '').trim();
  const claimHalal = Boolean(listing.claimHalal) && !certifier && !verifier;
  const claimHand = Boolean(listing.claimHand) && listing.halalSlaughter !== 'hand';
  if (!certifier && !slaughter && !verifier && !claimHalal && !claimHand) return null;
  const chip = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[13px] font-semibold leading-none';
  const claimChip = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 border border-gray-300 text-gray-800 text-[13px] font-semibold leading-none';
  const claimMonth = listing.claimCheckedAt && !isNaN(new Date(listing.claimCheckedAt).getTime())
    ? new Date(listing.claimCheckedAt).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', timeZone: 'UTC' })
    : '';
  const claimTitle = ['Source: ' + ((listing.claimSource || '').trim() || 'the business'), claimMonth ? 'checked ' + claimMonth : ''].filter(Boolean).join(', ');
  return (
    <div className="flex flex-wrap gap-2" aria-label="Halal details">
      {certifier && (
        <span className={chip}>
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          Halal certified by {certifier}
        </span>
      )}
      {slaughter && (
        <span className={chip}>
          <Check className="w-4 h-4" aria-hidden="true" />
          {slaughter}
        </span>
      )}
      {verifier && (
        <span className={chip}>
          <BadgeCheck className="w-4 h-4" aria-hidden="true" />
          Checked by {verifier}
        </span>
      )}
      {claimHalal && (
        <span className={claimChip} title={claimTitle}>
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          Halal, stated by the business
        </span>
      )}
      {claimHand && (
        <span className={claimChip} title={claimTitle}>
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          Hand-slaughtered, stated by the business
        </span>
      )}
    </div>
  );
};

/** How the listing's halal status is known: certifier, owner statement or team check, plus the date. */
export const HalalStatusBox: React.FC<{ listing: Listing }> = ({ listing }) => {
  const cats = (Array.isArray(listing.category) ? listing.category : [listing.category]).map((c) => String(c || '').toLowerCase());
  if (!cats.some((c) => HALAL_CATEGORIES.includes(c))) return null;

  const source = listing.halalSource;
  const certifier = (listing.halalCertifier || '').trim();
  let title = 'Halal';
  let detail = 'Listed as a halal place.';
  if (source === 'certified' && certifier) {
    title = `Halal certified by ${certifier}`;
    detail = 'Certification reported to Halal Ottawa.';
  } else if (source === 'certified') {
    title = 'Halal certified';
    detail = 'Certification reported to Halal Ottawa.';
  } else if (source === 'owner') {
    title = 'Halal, confirmed by the owner';
    detail = 'The owner or manager confirmed the halal status to Halal Ottawa.';
  } else if (source === 'team') {
    title = 'Halal, checked by Halal Ottawa';
    detail = 'Our team checked the halal status.';
  }
  const checked = formatDate(listing.halalCheckedAt);
  const subject = encodeURIComponent(`Halal status: ${listing.name}`);
  const body = encodeURIComponent(`Listing: https://www.halalottawa.ca${getListingUrl(listing)}\n\nWhat is wrong:\n`);

  return (
    <section aria-label="Halal status" className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 md:p-5 flex gap-3 md:gap-4 items-start">
      <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0 space-y-1">
        <p className="font-bold text-emerald-900 text-[15px] m-0">{title}</p>
        <p className="text-sm text-emerald-900/90 m-0">
          {detail}
          {checked && <> Last checked {checked}.</>}
        </p>
        <a
          href={`mailto:info@halalottawa.ca?subject=${subject}&body=${body}`}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-900 underline underline-offset-2 hover:text-emerald-700"
        >
          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
          Report an issue
        </a>
      </div>
    </section>
  );
};
