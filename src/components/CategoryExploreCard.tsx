import React from 'react';
import { Link } from 'react-router-dom';
import {
  CATEGORY_EXPLORE_ICON_PATHS,
  getCategoryExploreInfo,
  getCategoryExploreSubtitle,
  getCategoryExploreTitle,
} from '../utils/categoryExplore';

interface CategoryExploreCardProps {
  category: unknown;
  count?: number;
  className?: string;
}

/** "Explore more halal restaurants in Ottawa" card at the bottom of listing pages. */
export const CategoryExploreCard: React.FC<CategoryExploreCardProps> = ({ category, count, className = '' }) => {
  const info = getCategoryExploreInfo(category);
  const title = getCategoryExploreTitle(info);

  return (
    <div className={`bg-white rounded-3xl p-5 md:p-6 border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 ${className}`}>
      <div className="flex items-center gap-4 sm:gap-5 flex-1 min-w-0">
        <div className="w-12 h-12 md:w-[52px] md:h-[52px] rounded-2xl bg-red-50 text-[#e90b35] flex items-center justify-center shrink-0">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: CATEGORY_EXPLORE_ICON_PATHS[info.icon] }}
          />
        </div>
        <div className="min-w-0">
          <Link to={info.path} className="text-base md:text-lg font-bold text-gray-900 hover:text-[#e90b35] transition-colors">
            {title}
          </Link>
          <p className="text-sm text-gray-500 mt-1">{getCategoryExploreSubtitle(info, count)}</p>
        </div>
      </div>
      <Link
        to={info.path}
        aria-label={title}
        className="shrink-0 text-center px-7 py-3 bg-red-50 text-[#e90b35] font-bold rounded-xl hover:bg-red-100 transition-colors text-sm"
      >
        View all
      </Link>
    </div>
  );
};
