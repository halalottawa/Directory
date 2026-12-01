import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { SEO } from '../components/SEO';
import { getCanonicalUrl } from '../utils/url';
import { buildStaticPageStructuredData } from '../utils/structuredData';

const FAQ_ITEMS = [
  {
    question: "What is Halal Ottawa?",
    answer: "Halal Ottawa is a community directory that helps residents and visitors find fully halal restaurants, grocery stores and butchers, as well as mosques, Islamic schools and Muslim organizations in Ottawa and Gatineau."
  },
  {
    question: "What does fully halal mean on Halal Ottawa?",
    answer: "Every restaurant, bakery, butcher and food business on Halal Ottawa serves only halal meat, has no pork on the menu and serves no alcohol. Places that only offer a few halal options are not listed."
  },
  {
    question: "Is Halal Ottawa a halal certification body?",
    answer: "No. Halal Ottawa is a directory, not a certifier. If a specific certification or hand-slaughtered meat matters to you, ask the business which supplier and certification it uses."
  },
  {
    question: "Does Halal Ottawa include Gatineau?",
    answer: "Yes. Most listings are in Ottawa, but the directory also includes halal restaurants, grocery stores and butchers in Gatineau."
  },
  {
    question: "How often is the information updated?",
    answer: "Addresses, phone numbers and opening hours are checked regularly, and category pages show when they were last updated. Hours can change during Ramadan and holidays, so call ahead if you are unsure."
  },
  {
    question: "How can I add a business listing?",
    answer: "You can click on 'Add Listing' in the navigation menu. You'll need to create an account, fill out the business details (name, category, address, hours, photos), and submit it for review. Our team will approve it once verified."
  },
  {
    question: "Is it free to list my business?",
    answer: "Basic listings are completely free. We also offer featured listing options if you want to increase your visibility on our home page and search results."
  },
  {
    question: "How do you verify halal status?",
    answer: "We list a business only when it serves halal meat exclusively, with no pork and no alcohol, based on information from the owner, its certification where it has one, and reports from the community. If you notice an error, please report it to us right away."
  },
  {
    question: "How can I suggest community news or updates?",
    answer: "You can submit community news, mosque announcements, or local stories by reaching out to our editorial team at info@halalottawa.ca. All submissions are reviewed to ensure they benefit the Ottawa Muslim community."
  },
  {
    question: "How do I report a listing?",
    answer: "If you find information that is incorrect or a business that should no longer be listed, please contact us via email at info@halalottawa.ca with the listing details."
  }
];

export const FAQ: React.FC = () => {
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const faqs = FAQ_ITEMS;

  return (
    <div className="animate-in fade-in duration-500 bg-white md:max-w-[76rem] xl:max-w-[1336px] md:mx-auto md:w-[calc(100%-2rem)] lg:w-[calc(100%-4rem)] md:mt-8 md:rounded-3xl md:shadow-sm md:overflow-hidden md:border md:border-gray-100 md:mb-12">
      <SEO 
        title="FAQ" 
        description="Frequently Asked Questions (FAQ) about Halal Ottawa. Learn how we verify halal statuses, submit new listings, post events or jobs, and support the Ottawa Muslim community." 
        canonicalUrl={getCanonicalUrl("/faq")}
        structuredData={buildStaticPageStructuredData({
          urlPath: "/faq",
          title: "Frequently Asked Questions (FAQ) | Halal Ottawa",
          description: "Frequently Asked Questions (FAQ) about Halal Ottawa. Learn how we verify halal statuses, submit new listings, post events or jobs, and support the Ottawa Muslim community.",
          breadcrumbName: "FAQ"
        })}
      />

      <div className="pt-8 pb-12 px-6 md:px-12 max-w-3xl mx-auto space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs md:text-sm text-gray-500">
          <Link to="/" className="hover:text-[#e90b35] transition-colors">Home</Link>
          <span className="text-gray-300">›</span>
          <span className="font-semibold text-gray-900" aria-current="page">FAQ</span>
        </nav>

        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-red-50 rounded-3xl flex items-center justify-center text-[#e90b35] mx-auto">
            <HelpCircle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Frequently Asked Questions</h1>
            <p className="text-gray-500 max-w-2xl mx-auto">
              Everything you need to know about using Halal Ottawa. Can't find what you're looking for? Reach out to our team.
            </p>
          </div>
        </div>
          
        <div className="space-y-4">
            {FAQ_ITEMS.map((item, index) => (
              <div 
                key={index}
                className="border border-gray-100 rounded-xl overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(openIndex === index ? null : index)}
                  className="w-full flex items-center justify-between p-4 md:p-6 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="font-bold text-gray-900">{item.question}</span>
                  {openIndex === index ? (
                    <ChevronUp className="w-5 h-5 text-[#e90b35]" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </button>
                <div 
                  className="transition-all duration-300 ease-in-out overflow-hidden"
                  style={{ maxHeight: openIndex === index ? '500px' : '0', opacity: openIndex === index ? 1 : 0 }}
                >
                  <div className="px-6 pb-6 text-gray-600 leading-relaxed font-normal">
                    {item.answer}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-16 p-8 bg-red-50 rounded-2xl text-center">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Still have questions?</h3>
            <p className="text-gray-600 mb-6">We're here to help you with any inquiries you might have.</p>
            <a 
              href="mailto:info@halalottawa.ca"
              className="inline-flex items-center px-6 py-3 bg-[#e90b35] text-white font-bold rounded-xl hover:bg-[#d00a30] transition-colors shadow-lg shadow-red-100"
            >
              Contact Support
            </a>
          </div>
      </div>
    </div>
  );
};
