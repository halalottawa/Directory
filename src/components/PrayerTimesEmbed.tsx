import { useEffect, useState } from 'react';

/**
 * Only prayer-time widgets from these hosts are embedded, so a bad value in
 * Firestore can never load an arbitrary page inside a listing.
 */
const ALLOWED_HOSTS = ['mawaqit.net'];

export function getPrayerTimesEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.replace(/^www\./, '');
    if (!ALLOWED_HOSTS.includes(host)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** The mosque's own live prayer-times widget, rendered after hydration. */
export function PrayerTimesEmbed({ url, name }: { url?: string; name: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const src = getPrayerTimesEmbedUrl(url);
  if (!src || !mounted) return null;

  return (
    <section id="prayer-times" className="space-y-4 pt-4 border-t border-gray-50">
      <h2 className="text-xl font-bold">Prayer times</h2>
      <div className="rounded-3xl overflow-hidden border border-gray-100 bg-gray-900">
        <iframe
          src={src}
          title={`${name} prayer times`}
          loading="lazy"
          className="block w-full border-0"
          style={{ aspectRatio: '16 / 10', minHeight: 220 }}
          sandbox="allow-scripts allow-same-origin allow-popups"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </section>
  );
}
