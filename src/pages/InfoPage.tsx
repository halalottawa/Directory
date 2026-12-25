import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Mail } from 'lucide-react';
import { SEO } from '../components/SEO';
import { getCanonicalUrl } from '../utils/url';
import { buildStaticPageStructuredData } from '../utils/structuredData';
import { InfoPageContent, fillPlaceCount } from '../utils/infoPagesContent';

/** About and Contact pages: same card layout as the server-rendered version. */
export const InfoPage: React.FC<{ page: InfoPageContent }> = ({ page }) => {
  const Icon = page.icon === 'mail' ? Mail : Info;
  // Live number of listings for the About page: from the server-rendered data first, then refreshed.
  const [placeCount, setPlaceCount] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const w = window as any;
    return w.__INITIAL_ROUTE_TYPE__ === 'info' && typeof w.__INITIAL_DATA__?.placeCount === 'number'
      ? w.__INITIAL_DATA__.placeCount
      : null;
  });
  const needsCount = page.sections.some((section) => section.html.includes('{count}'));
  useEffect(() => {
    if (!needsCount) return;
    let active = true;
    fetch('/api/home')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && typeof d?.totalCount === 'number') setPlaceCount(d.totalCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [needsCount]);
  return (
    <div className="animate-in fade-in duration-500 bg-white md:max-w-[76rem] xl:max-w-[1336px] md:mx-auto md:w-[calc(100%-2rem)] lg:w-[calc(100%-4rem)] md:mt-8 md:rounded-3xl md:shadow-sm md:overflow-hidden md:border md:border-gray-100 md:mb-12">
      <SEO
        title={page.metaTitle}
        description={page.description}
        disableSuffix={true}
        canonicalUrl={getCanonicalUrl(page.path)}
        structuredData={buildStaticPageStructuredData({
          urlPath: page.path,
          title: page.metaTitle,
          description: page.description,
          breadcrumbName: page.breadcrumb,
        })}
      />
      <div className="pt-8 pb-12 px-6 md:px-12 max-w-3xl mx-auto space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
          <Link to="/" className="hover:text-[#e90b35] transition-colors">Home</Link>
          <span className="text-gray-300">›</span>
          <span className="font-semibold text-gray-900" aria-current="page">{page.breadcrumb}</span>
        </nav>
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-red-50 rounded-3xl flex items-center justify-center text-[#e90b35] mx-auto">
            <Icon className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">{page.h1}</h1>
            <p className="text-gray-500">{page.lead}</p>
          </div>
        </div>
        <div className="space-y-4">
          {page.sections.map((section) => (
            <section key={section.heading} className="bg-white border border-gray-100 rounded-2xl p-5 md:p-6 shadow-sm text-left">
              <h2 className="text-lg font-bold text-gray-900 mb-3">{section.heading}</h2>
              <div
                className="text-gray-600 text-sm md:text-base leading-relaxed space-y-2"
                dangerouslySetInnerHTML={{ __html: fillPlaceCount(section.html, placeCount) }}
              />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export default InfoPage;
