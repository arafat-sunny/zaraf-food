import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Leaf,
  PhoneCall,
  ShieldCheck,
  Sprout,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEFAULT_HOMEPAGE_SECTIONS } from '../data/defaultCatalog';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import type { HeroBannerItem } from '../types/ecommerce';
import { formatLocalBdPhone } from '../utils/bangladesh';

const FALLBACK_BANNERS: HeroBannerItem[] =
  (DEFAULT_HOMEPAGE_SECTIONS[0].content?.banners as HeroBannerItem[]) || [];

function localizeLegacySectionText(
  sectionKey: string,
  title: string,
  subtitle?: string,
  ctaLabel?: string,
  secondaryCtaLabel?: string
) {
  const isLegacyEnglish = (v?: string) => Boolean(v && /^[A-Za-z0-9\s,&.'’\-—·:()]+$/.test(v));

  if (sectionKey === 'hero') {
    return {
      title: isLegacyEnglish(title) ? 'প্রকৃতির বিশুদ্ধতা, প্রতিদিনের খাবারে' : title,
      subtitle:
        !subtitle || isLegacyEnglish(subtitle)
          ? 'ভেজালমুক্ত খাঁটি মধু, প্রিমিয়াম সুক্কারি খেজুর, ঐতিহ্যবাহী পাটালি গুড়, খাঁটি গাওয়া ঘি ও স্বাস্থ্যকর বাদাম ঘরে বসেই অর্ডার করুন।'
          : subtitle,
      ctaLabel: !ctaLabel || isLegacyEnglish(ctaLabel) ? 'এখনই কিনুন' : ctaLabel,
      secondaryCtaLabel:
        !secondaryCtaLabel || isLegacyEnglish(secondaryCtaLabel)
          ? 'সব ক্যাটাগরি দেখুন'
          : secondaryCtaLabel,
    };
  }
  if (sectionKey === 'featured_categories') {
    return {
      title: isLegacyEnglish(title) ? 'বিশুদ্ধ পণ্যের সম্ভার' : title,
      subtitle:
        !subtitle || isLegacyEnglish(subtitle)
          ? 'আপনার পছন্দের ক্যাটাগরি থেকে প্রয়োজনীয় খাবার বেছে নিন'
          : subtitle,
      ctaLabel: !ctaLabel || isLegacyEnglish(ctaLabel) ? 'সকল ক্যাটাগরি' : ctaLabel,
      secondaryCtaLabel,
    };
  }
  if (sectionKey === 'best_sellers') {
    return {
      title: isLegacyEnglish(title) ? 'জনপ্রিয় ও সেরা পণ্যসমূহ' : title,
      subtitle:
        !subtitle || isLegacyEnglish(subtitle)
          ? 'প্রাকৃতিক মধু, খেজুর, গাওয়া ঘি ও খাঁটি পাটালি গুড় — সরাসরি আপনার ঠিকানায়'
          : subtitle,
      ctaLabel: !ctaLabel || isLegacyEnglish(ctaLabel) ? 'সব পণ্য দেখুন' : ctaLabel,
      secondaryCtaLabel,
    };
  }
  if (sectionKey === 'why_zaraf') {
    return {
      title: isLegacyEnglish(title) ? 'ঐতিহ্যের স্বাদ, পরিবারের জন্য নিরাপদ' : title,
      subtitle:
        !subtitle || isLegacyEnglish(subtitle)
          ? 'গ্রামবাংলার মৌসুমি ফসল থেকে সরাসরি সংগ্রহ করে নিরাপদ ও পরিচ্ছন্ন প্যাকেটে আমরা খাবার পৌঁছে দিই।'
          : subtitle,
      ctaLabel: !ctaLabel || isLegacyEnglish(ctaLabel) ? 'আমাদের মান ও প্রক্রিয়া' : ctaLabel,
      secondaryCtaLabel,
    };
  }
  if (sectionKey === 'faq_newsletter') {
    return {
      title: isLegacyEnglish(title) ? 'সাধারণ জিজ্ঞাসা ও তথ্য' : title,
      subtitle:
        !subtitle || isLegacyEnglish(subtitle)
          ? 'অর্ডার, ডেলিভারি চার্জ ও পণ্য সংরক্ষণ নিয়ে সাধারণ প্রশ্নের উত্তর'
          : subtitle,
      ctaLabel,
      secondaryCtaLabel,
    };
  }
  return { title, subtitle, ctaLabel, secondaryCtaLabel };
}

export const HomePage: React.FC = () => {
  const {
    homepageSections,
    categories,
    products,
    testimonials,
    pages,
    businessSettings,
    themeSettings,
  } = useStore();

  const mobileProductGridClass =
    (themeSettings.mobileProductColumns ?? 2) === 1
      ? 'grid-cols-1 gap-6'
      : 'grid-cols-2 gap-3 sm:gap-6';

  const shouldReduceMotion = useReducedMotion();
  const [bannerIndex, setBannerIndex] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);

  const heroSection = homepageSections.find((s) => s.sectionKey === 'hero');
  const configuredBanners = (heroSection?.content?.banners as HeroBannerItem[] | undefined) || [];
  const heroBanners = configuredBanners.length > 0 ? configuredBanners : FALLBACK_BANNERS;

  useEffect(() => {
    if (bannerIndex >= heroBanners.length) {
      setBannerIndex(0);
    }
  }, [bannerIndex, heroBanners.length]);

  useEffect(() => {
    if (heroBanners.length <= 1 || bannerPaused || shouldReduceMotion) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % heroBanners.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [heroBanners.length, bannerPaused, shouldReduceMotion]);

  const faqPage = pages.find((p) => p.slug === 'faq');
  const faqItems = faqPage?.items || [];

  const renderSection = (secKey: string, sec: (typeof homepageSections)[number]) => {
    // Blog/Article system is intentionally removed
    if (secKey === 'latest_blog') return null;

    const localized = localizeLegacySectionText(
      secKey,
      sec.title,
      sec.subtitle,
      sec.ctaLabel,
      sec.secondaryCtaLabel
    );

    switch (secKey) {
      case 'hero': {
        const content = (sec.content || {}) as Record<string, unknown>;
        const leftTitle =
          typeof content.highlightProductTitle === 'string' && content.highlightProductTitle
            ? content.highlightProductTitle
            : 'প্রিমিয়াম সুক্কারি মুফাত্তাল খেজুর';
        const leftSub =
          typeof content.highlightProductSubtitle === 'string' && content.highlightProductSubtitle
            ? content.highlightProductSubtitle
            : 'সারা বাংলাদেশে হোম ডেলিভারি';
        const leftImg =
          typeof content.highlightProductImage === 'string' && content.highlightProductImage
            ? content.highlightProductImage
            : '/assets/aistudio/image_f996ec84.png';
        const rightTitle =
          typeof content.promoCardTitle === 'string' && content.promoCardTitle
            ? content.promoCardTitle
            : 'খাঁটি গাওয়া ঘি ও আখের চিনি';
        const rightSub =
          typeof content.promoCardSubtitle === 'string' && content.promoCardSubtitle
            ? content.promoCardSubtitle
            : 'ছোট ব্যাচে তৈরি ও নিরাপদ প্যাকিং';
        const rightImg =
          typeof content.promoCardImage === 'string' && content.promoCardImage
            ? content.promoCardImage
            : '/assets/aistudio/image_56b2cbc3.png';

        const activeBanner = heroBanners[bannerIndex] || heroBanners[0];

        return (
          <section
            key={sec.id}
            style={{ backgroundColor: sec.backgroundColor || '#FFFDF5' }}
            className="relative overflow-hidden border-b border-[#E6E9DF] font-bengali"
          >
            {/* Subtle botanical background accents */}
            <svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              className="pointer-events-none absolute -top-12 -right-12 w-72 h-72 text-[#097308]/5"
              fill="currentColor"
            >
              <path d="M100 15 C140 55 155 110 100 185 C45 110 60 55 100 15 Z" />
            </svg>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16">
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="text-center max-w-3xl mx-auto"
              >
                <h1 className="font-display font-bengali text-3xl sm:text-5xl lg:text-[3.4rem] font-bold text-[#202820] leading-[1.18] text-balance">
                  {localized.title}
                </h1>
                {localized.subtitle && (
                  <p className="mt-4 text-base sm:text-lg text-[#697568] max-w-2xl mx-auto leading-relaxed">
                    {localized.subtitle}
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
                  <Link
                    to={sec.ctaLink || '/shop'}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08] transition-all hover:scale-[1.02]"
                  >
                    <span>{localized.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to={sec.secondaryCtaLink || '/categories'}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-[#E6E9DF] text-[#202820] text-sm font-semibold hover:border-[#097308] transition-colors"
                  >
                    <span>{localized.secondaryCtaLabel}</span>
                  </Link>
                </div>
              </motion.div>

              {/* Editorial Layered Hero Showcase with Animated Multi-Banner Carousel */}
              <div className="mt-9 lg:mt-11 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Floating Left Product Highlight Card */}
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.08 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                  className="lg:col-span-3 bg-white border border-[#E6E9DF] rounded-2xl p-4 flex flex-col justify-between order-2 lg:order-1"
                >
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F0E4]">
                    <img
                      src={leftImg}
                      alt={leftTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </div>
                  <div className="mt-4">
                    <p className="text-xs text-[#097308] font-semibold">মৌসুমি সংগ্রহ</p>
                    <h2 className="text-base font-bold text-[#202820] mt-1">{leftTitle}</h2>
                    <p className="text-xs text-[#697568] mt-1">{leftSub}</p>
                    <Link
                      to="/shop?category=jaggery-sugarcane"
                      className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-[#097308] hover:underline"
                    >
                      <span>গুড় ও চিনি দেখুন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>

                {/* Central Animated Multi-Banner Carousel */}
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.12 }}
                  onMouseEnter={() => setBannerPaused(true)}
                  onMouseLeave={() => setBannerPaused(false)}
                  className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#E6E9DF] bg-[#F5F0E4] min-h-[300px] sm:min-h-[380px] order-1 lg:order-2"
                >
                  {activeBanner && (
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeBanner.id || bannerIndex}
                        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 1.03 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        className="absolute inset-0"
                      >
                        <img
                          src={activeBanner.imageUrl || sec.imageUrl || '/assets/aistudio/image_1a4c7eba.png'}
                          alt={activeBanner.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                          <div className="max-w-md">
                            {activeBanner.tag && (
                              <p className="text-xs text-[#F8D76B] font-semibold mb-1">
                                {activeBanner.tag}
                              </p>
                            )}
                            <h2 className="text-lg sm:text-2xl font-bold leading-snug">
                              {activeBanner.title}
                            </h2>
                            {activeBanner.subtitle && (
                              <p className="text-xs sm:text-sm text-white/85 mt-1 line-clamp-2">
                                {activeBanner.subtitle}
                              </p>
                            )}
                          </div>
                          <Link
                            to={activeBanner.ctaLink || '/shop'}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EAAF08] text-[#202820] text-xs font-bold hover:bg-[#F8D76B] transition-colors whitespace-nowrap shrink-0 self-start sm:self-end"
                          >
                            <span>{activeBanner.ctaLabel || 'এখনই দেখুন'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  )}

                  {heroBanners.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="আগের ব্যানার"
                        onClick={() =>
                          setBannerIndex((prev) => (prev - 1 + heroBanners.length) % heroBanners.length)
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#202820] hover:bg-white shadow flex items-center justify-center transition-transform hover:scale-105"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="পরের ব্যানার"
                        onClick={() => setBannerIndex((prev) => (prev + 1) % heroBanners.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#202820] hover:bg-white shadow flex items-center justify-center transition-transform hover:scale-105"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 bg-black/35 backdrop-blur-xs px-2.5 py-1.5 rounded-full">
                        {heroBanners.map((b, idx) => (
                          <button
                            key={b.id || idx}
                            type="button"
                            aria-label={`ব্যানার ${idx + 1}`}
                            onClick={() => setBannerIndex(idx)}
                            className={`h-2 rounded-full transition-all ${
                              idx === bannerIndex ? 'w-5 bg-[#EAAF08]' : 'w-2 bg-white/70 hover:bg-white'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </motion.div>

                {/* Supporting Right Promotional Card */}
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.16 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                  className="lg:col-span-3 bg-[#EEF5E9] border border-[#E6E9DF] rounded-2xl p-4 flex flex-col justify-between order-3"
                >
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-white">
                    <img
                      src={rightImg}
                      alt={rightTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                  </div>
                  <div className="mt-4">
                    <p className="text-xs text-[#064F08] font-semibold">প্রতিদিনের খাঁটি খাবার</p>
                    <h2 className="text-base font-bold text-[#202820] mt-1">{rightTitle}</h2>
                    <p className="text-xs text-[#697568] mt-1">{rightSub}</p>
                    <Link
                      to="/shop?category=pure-ghee-pantry"
                      className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-[#064F08] hover:underline"
                    >
                      <span>ঘি ও খাদ্যপণ্য দেখুন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>
        );
      }

      case 'trust_indicators':
        return (
          <section
            key={sec.id}
            style={{ backgroundColor: sec.backgroundColor || '#EEF5E9' }}
            className="border-b border-[#E6E9DF] font-bengali"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
            >
              <div className="flex items-start gap-3">
                <Sprout className="w-5 h-5 text-[#097308] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#202820]">সরাসরি মৌসুমি সংগ্রহ</h3>
                  <p className="text-xs text-[#697568] mt-0.5">
                    কোনো ক্ষতিকর রঙ বা ভেজাল ছাড়াই খাঁটি ও প্রাকৃতিক পণ্য।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#097308] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#202820]">নিরাপদ ও পরিচ্ছন্ন প্যাকিং</h3>
                  <p className="text-xs text-[#697568] mt-0.5">
                    ফুড-গ্রেড বয়াম ও সুরক্ষিত প্যাকেটে সতেজতা বজায় রেখে ডেলিভারি।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Truck className="w-5 h-5 text-[#097308] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#202820]">৬৪ জেলায় হোম ডেলিভারি</h3>
                  <p className="text-xs text-[#697568] mt-0.5">
                    ঢাকা সিটিতে ৬০ টাকা ও ঢাকার বাইরে ১২০ টাকায় ক্যাশ অন ডেলিভারি।
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <PhoneCall className="w-5 h-5 text-[#097308] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#202820]">সরাসরি ফোনে সাহায্য</h3>
                  <p className="text-xs text-[#697568] mt-0.5">
                    যেকোনো প্রয়োজনে কল বা হোয়াটসঅ্যাপ করুন: {formatLocalBdPhone(businessSettings.phone)}
                  </p>
                </div>
              </div>
            </motion.div>
          </section>
        );

      case 'featured_categories':
        return (
          <motion.section
            key={sec.id}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.45 }}
            style={{ backgroundColor: sec.backgroundColor || '#FFFDF5' }}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-12 font-bengali"
          >
            <div className="flex items-end justify-between gap-4 mb-7">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202820]">{localized.title}</h2>
                {localized.subtitle && <p className="text-sm text-[#697568] mt-1">{localized.subtitle}</p>}
              </div>
              <Link
                to={sec.ctaLink || '/categories'}
                className="text-xs sm:text-sm font-semibold text-[#097308] hover:underline whitespace-nowrap shrink-0"
              >
                {localized.ctaLabel} →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {categories.slice(0, 8).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="group bg-white border border-[#E6E9DF] rounded-xl overflow-hidden hover:border-[#097308] hover:-translate-y-1 transition-all duration-200"
                >
                  <div className="aspect-[4/3] bg-[#F5F0E4] overflow-hidden">
                    {cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.nameBn || cat.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Leaf className="w-8 h-8 text-[#097308]/50" />
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <h3 className="text-sm font-bold text-[#202820] group-hover:text-[#097308] truncate">
                      {cat.nameBn || cat.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </motion.section>
        );

      case 'best_sellers': {
        const showcaseProducts = products
          .filter((p) => p.published && !p.archived)
          .slice(0, 8);
        return (
          <motion.section
            key={sec.id}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.45 }}
            style={{ backgroundColor: sec.backgroundColor || '#FFFDF5' }}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-12 font-bengali"
          >
            <div className="flex items-end justify-between gap-4 mb-7">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202820]">{localized.title}</h2>
                {localized.subtitle && <p className="text-sm text-[#697568] mt-1">{localized.subtitle}</p>}
              </div>
              <Link
                to={sec.ctaLink || '/shop'}
                className="text-xs sm:text-sm font-semibold text-[#097308] hover:underline whitespace-nowrap shrink-0"
              >
                {localized.ctaLabel} →
              </Link>
            </div>
            <div className={`grid ${mobileProductGridClass} sm:grid-cols-2 lg:grid-cols-4`}>
              {showcaseProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </motion.section>
        );
      }

      case 'why_zaraf':
        return (
          <section
            key={sec.id}
            style={{ backgroundColor: sec.backgroundColor || '#F5F0E4' }}
            className="border-y border-[#E6E9DF] my-6 font-bengali"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold text-[#097308] mb-2">জারাফ ফুড · বিশুদ্ধতার অঙ্গীকার</p>
                <h2 className="text-2xl sm:text-4xl font-bold text-[#202820] leading-tight">
                  {localized.title}
                </h2>
                {localized.subtitle && (
                  <p className="text-sm sm:text-base text-[#697568] mt-3 leading-relaxed">
                    {localized.subtitle}
                  </p>
                )}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="bg-white/95 border border-[#E6E9DF] rounded-xl p-4">
                    <h3 className="font-bold text-[#202820]">ভেজালমুক্ত ও খাঁটি</h3>
                    <p className="text-xs text-[#697568] mt-1">
                      আমাদের মধু, গাওয়া ঘি ও গুড়ে কোনো কৃত্রিম চিনি বা কেমিক্যাল মেশানো হয় না।
                    </p>
                  </div>
                  <div className="bg-white/95 border border-[#E6E9DF] rounded-xl p-4">
                    <h3 className="font-bold text-[#202820]">সহজ ও সাশ্রয়ী দাম</h3>
                    <p className="text-xs text-[#697568] mt-1">
                      সঠিক ওজন, নির্দিষ্ট ডেলিভারি চার্জ ও হাতে পেয়ে টাকা দেওয়ার সুবিধা।
                    </p>
                  </div>
                </div>
                <Link
                  to={sec.ctaLink || '/quality'}
                  className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08] transition-colors"
                >
                  <span>{localized.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="lg:col-span-6">
                <div className="rounded-2xl overflow-hidden border border-[#E6E9DF] bg-white aspect-[4/3]">
                  <img
                    src={sec.imageUrl || '/assets/aistudio/image_de10e928.png'}
                    alt="জারাফ ফুডের খাঁটি খাবার"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </motion.div>
          </section>
        );

      case 'faq_newsletter':
        return (
          <section
            key={sec.id}
            style={{ backgroundColor: sec.backgroundColor || '#EEF5E9' }}
            className="border-t border-[#E6E9DF] py-12 font-bengali"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.45 }}
              className="max-w-4xl mx-auto px-4 sm:px-6"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202820]">{localized.title}</h2>
                {localized.subtitle && <p className="text-sm text-[#697568] mt-1">{localized.subtitle}</p>}
              </div>
              <div className="space-y-3">
                {faqItems.slice(0, 4).map((faq, idx) => (
                  <details
                    key={idx}
                    className="group bg-white border border-[#E6E9DF] rounded-xl p-4"
                  >
                    <summary className="flex items-center justify-between cursor-pointer text-sm font-semibold text-[#202820] list-none">
                      <span>{faq.question}</span>
                      <ChevronDown className="w-4 h-4 text-[#697568] group-open:rotate-180 transition-transform" />
                    </summary>
                    <p className="mt-2.5 text-sm text-[#697568] leading-relaxed">{faq.answer}</p>
                  </details>
                ))}
              </div>
              <div className="text-center mt-6">
                <Link to="/faq" className="text-xs font-semibold text-[#097308] hover:underline">
                  সব প্রশ্ন ও নিয়মাবলী দেখুন →
                </Link>
              </div>
            </motion.div>
          </section>
        );

      default:
        return (
          <section
            key={sec.id}
            style={{ backgroundColor: sec.backgroundColor || '#FFFDF5' }}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-10 font-bengali"
          >
            <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-bold text-[#202820]">{sec.title}</h2>
                {sec.subtitle && <p className="text-sm text-[#697568] mt-1">{sec.subtitle}</p>}
              </div>
              {sec.ctaLabel && (
                <Link
                  to={sec.ctaLink || '/shop'}
                  className="px-5 py-2.5 rounded-xl bg-[#097308] text-white text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  {sec.ctaLabel}
                </Link>
              )}
            </div>
          </section>
        );
    }
  };

  return (
    <>
      <SeoHead
        title="জারাফ ফুড (ZARAF FOOD) — প্রকৃতির বিশুদ্ধতা | খাঁটি অর্গানিক খাবার"
        description="খাঁটি প্রাকৃতিক মধু, সুক্কারি খেজুর, পাটালি গুড়, গাওয়া ঘি ও বাছাইকৃত বাদাম ঘরে বসেই অর্ডার করুন। সারা বাংলাদেশে হোম ডেলিভারি।"
      />
      {homepageSections
        .filter((s) => s.enabled && s.sectionKey !== 'latest_blog')
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((s) => renderSection(s.sectionKey, s))}

      {testimonials.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 font-bengali">
          <h2 className="text-2xl font-bold text-[#202820] mb-6">ক্রেতাদের অভিজ্ঞতা</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {testimonials.slice(0, 3).map((t) => (
              <div key={t.id} className="bg-white border border-[#E6E9DF] rounded-xl p-5">
                <p className="text-sm text-[#202820] leading-relaxed">“{t.quote}”</p>
                <p className="mt-3 text-xs font-semibold text-[#097308]">
                  {t.name} {t.location ? `· ${t.location}` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};
