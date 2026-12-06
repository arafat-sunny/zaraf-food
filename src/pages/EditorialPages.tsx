import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_CMS_PAGES } from '../data/defaultCatalog';
import { formatLocalBdPhone } from '../utils/bangladesh';
import { SeoHead } from '../components/SeoHead';

export const CmsContentPage: React.FC<{ forcedSlug?: string }> = ({ forcedSlug }) => {
  const { type } = useParams<{ type: string }>();
  const slug = forcedSlug || type || 'about';
  const { pages, businessSettings } = useStore();
  const storedPage = pages.find((p) => p.slug === slug);
  const fallbackPage = DEFAULT_CMS_PAGES.find((p) => p.slug === slug);

  // If previously seeded Firestore doc is still English, seamlessly prefer Bengali default copy
  const isEnglishText = (v?: string) => Boolean(v && /^[A-Za-z0-9\s,&.'’\-—·:()/]+$/.test(v));
  const page = storedPage
    ? isEnglishText(storedPage.title) && fallbackPage
      ? fallbackPage
      : storedPage
    : fallbackPage;

  if (!page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center font-bengali">
        <h1 className="text-2xl font-bold">পৃষ্ঠাটি খুঁজে পাওয়া যায়নি</h1>
        <Link to="/" className="inline-block mt-4 text-sm font-semibold text-[#097308] underline">
          হোম পেজে ফিরে যান
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 font-bengali">
      <SeoHead
        title={page.seoTitle || `${page.title} — জারাফ ফুড`}
        description={page.seoDescription || page.subtitle || page.title}
      />
      <p className="text-xs font-semibold text-[#097308]">জারাফ ফুড · প্রয়োজনীয় তথ্য</p>
      <h1 className="text-3xl sm:text-4xl font-bold text-[#202820] mt-1">{page.title}</h1>
      {page.subtitle && <p className="text-base text-[#697568] mt-2">{page.subtitle}</p>}

      <div className="mt-8 bg-white border border-[#E6E9DF] rounded-2xl p-6 sm:p-8 space-y-5">
        <p className="text-sm text-[#202820] leading-relaxed whitespace-pre-line">{page.body}</p>

        {page.items && page.items.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[#E6E9DF]">
            {page.items.map((item, i) => (
              <details key={i} className="group border border-[#E6E9DF] rounded-xl p-4">
                <summary className="flex items-center justify-between cursor-pointer text-sm font-semibold text-[#202820] list-none">
                  <span>{item.question}</span>
                  <ChevronDown className="w-4 h-4 text-[#697568] group-open:rotate-180 transition-transform" />
                </summary>
                <p className="mt-2 text-sm text-[#697568] leading-relaxed">{item.answer}</p>
              </details>
            ))}
          </div>
        )}

        {slug === 'contact' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E6E9DF] text-xs">
            <div className="p-4 rounded-xl bg-[#EEF5E9] space-y-1">
              <MapPin className="w-4 h-4 text-[#097308]" />
              <p className="font-bold text-[#202820]">ঠিকানা</p>
              <p className="text-[#697568]">সাভার, ঢাকা, বাংলাদেশ</p>
            </div>
            <div className="p-4 rounded-xl bg-[#EEF5E9] space-y-1">
              <Phone className="w-4 h-4 text-[#097308]" />
              <p className="font-bold text-[#202820]">মোবাইল নাম্বার</p>
              <p className="text-[#697568]">{formatLocalBdPhone(businessSettings.phone)}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#EEF5E9] space-y-1">
              <MessageCircle className="w-4 h-4 text-[#097308]" />
              <p className="font-bold text-[#202820]">হোয়াটসঅ্যাপ ও ফেসবুক</p>
              <a
                href={`https://wa.me/${businessSettings.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#097308] underline block font-semibold"
              >
                হোয়াটসঅ্যাপে মেসেজ দিন
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
