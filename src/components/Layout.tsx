import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Heart,
  Home,
  LayoutGrid,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatLocalBdPhone } from '../utils/bangladesh';
import { CartDrawer } from './CartDrawer';
import { QuickViewModal } from './QuickViewModal';
import { SearchOverlay } from './SearchOverlay';
import { subscribeNewsletter } from '../services/firestoreService';

const BENGALI_ROUTE_LABELS: Record<string, string> = {
  '/': 'হোম',
  '/shop': 'সব পণ্য',
  '/categories': 'ক্যাটাগরি',
  '/quality': 'আমাদের মান',
  '/track-order': 'অর্ডার ট্র্যাক',
  '/about': 'আমাদের সম্পর্কে',
  '/contact': 'যোগাযোগ করুন',
  '/faq': 'সাধারণ প্রশ্ন (FAQ)',
  '/policy/shipping': 'ডেলিভারি নীতিমালা',
  '/policy/returns': 'রিটার্ন ও রিফান্ড নীতি',
  '/policy/privacy': 'গোপনীয়তা নীতি',
  '/policy/terms': 'শর্তাবলী',
};

function getBengaliNavLabel(path: string, fallback: string, labelBn?: string) {
  if (BENGALI_ROUTE_LABELS[path]) return BENGALI_ROUTE_LABELS[path];
  if (labelBn) return labelBn;
  return fallback;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    announcement,
    navigationMenus,
    businessSettings,
    themeSettings,
    cart,
    wishlist,
    user,
    isAdmin,
    setCartDrawerOpen,
    setSearchOpen,
    toasts,
    dismissToast,
    pushToast,
  } = useStore();

  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);

  const headerItems = (
    navigationMenus.find((m) => m.location === 'header')?.items || []
  )
    .filter((i) => !i.path.startsWith('/blog'))
    .slice(0, 5);

  const quickLinks = (
    navigationMenus.find((m) => m.location === 'footer_quick')?.items || []
  ).filter((i) => !i.path.startsWith('/blog'));

  const serviceLinks = (
    navigationMenus.find((m) => m.location === 'footer_service')?.items || []
  ).filter((i) => !i.path.startsWith('/blog'));

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) {
      pushToast('error', 'দয়া করে সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    setSubmittingNews(true);
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterEmail('');
      pushToast('success', 'জারাফ ফুডের আপডেট পেতে যুক্ত হওয়ার জন্য ধন্যবাদ।');
    } catch {
      pushToast('error', 'এখন যুক্ত করা যাচ্ছে না। একটু পর আবার চেষ্টা করুন।');
    } finally {
      setSubmittingNews(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFDF5] text-[#202820] font-bengali pb-16 lg:pb-0">
      {announcement.enabled && (
        <div className="bg-[#064F08] text-white text-xs py-2 px-4 text-center">
          <Link to={announcement.link || '/shop'} className="hover:underline">
            {announcement.text.includes('Home delivery')
              ? 'সারা বাংলাদেশে হোম ডেলিভারি · ঢাকা সিটি ৬০ টাকা, ঢাকার বাইরে ১২০ টাকা · হেল্পলাইন: 01797-968146'
              : announcement.text}
          </Link>
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FFFDF5]/95 backdrop-blur-md border-b border-[#E6E9DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Official Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            <img
              src={themeSettings.logoLightUrl}
              alt="জারাফ ফুড"
              className="h-9 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </Link>

          {/* Zone 2: Concise Single-Line Bengali Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-[#202820]">
            {headerItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#097308] text-[#097308]'
                      : 'border-transparent hover:text-[#097308]'
                  }`
                }
              >
                {getBengaliNavLabel(item.path, item.label, item.labelBn)}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Functional Storefront Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              aria-label="পণ্য খুঁজুন"
              onClick={() => setSearchOpen(true)}
              className="p-2 rounded-lg text-[#202820] hover:bg-[#EEF5E9] transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            <Link
              to="/account?tab=wishlist"
              aria-label="পছন্দের তালিকা"
              className="relative p-2 rounded-lg text-[#202820] hover:bg-[#EEF5E9] transition-colors hidden sm:inline-flex"
            >
              <Heart className="w-5 h-5" />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EAAF08] text-[#202820] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to={isAdmin ? '/admin' : '/account'}
              aria-label={isAdmin ? 'অ্যাডমিন প্যানেল' : 'আমার অ্যাকাউন্ট'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#202820] hover:bg-[#EEF5E9] transition-colors whitespace-nowrap shrink-0"
            >
              {isAdmin ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#097308]" />
                  <span className="hidden sm:inline">অ্যাডমিন</span>
                </>
              ) : (
                <>
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">{user ? 'অ্যাকাউন্ট' : 'লগইন'}</span>
                </>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#097308] text-white text-xs font-semibold hover:bg-[#064F08] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">ব্যাগ ({cartCount})</span>
            </button>

            <button
              type="button"
              aria-label="মেনু খুলুন"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#202820] hover:bg-[#EEF5E9]"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Side Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/45 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="w-72 bg-[#FFFDF5] h-full p-6 flex flex-col justify-between border-r border-[#E6E9DF]"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#E6E9DF]">
                  <img
                    src={themeSettings.logoLightUrl}
                    alt="জারাফ ফুড"
                    className="h-8 w-auto object-contain"
                  />
                  <button
                    type="button"
                    aria-label="মেনু বন্ধ করুন"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-[#F5F0E4]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="mt-6 flex flex-col gap-1.5">
                  {headerItems.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#202820] hover:bg-[#EEF5E9]"
                    >
                      {getBengaliNavLabel(item.path, item.label, item.labelBn)}
                    </Link>
                  ))}
                  <Link
                    to="/track-order"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#202820] hover:bg-[#EEF5E9]"
                  >
                    অর্ডার ট্র্যাক করুন
                  </Link>
                  <Link
                    to="/contact"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#202820] hover:bg-[#EEF5E9]"
                  >
                    যোগাযোগ করুন
                  </Link>
                  <Link
                    to="/account"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm font-medium text-[#202820] hover:bg-[#EEF5E9]"
                  >
                    আমার অ্যাকাউন্ট
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3 py-2.5 rounded-lg text-sm font-semibold text-[#097308] bg-[#EEF5E9]"
                    >
                      অ্যাডমিন ড্যাশবোর্ড
                    </Link>
                  )}
                </nav>
              </div>
              <div className="pt-4 border-t border-[#E6E9DF] text-xs text-[#697568]">
                <p>সাভার, ঢাকা, বাংলাদেশ</p>
                <p className="mt-1">হোয়াটসঅ্যাপ: {formatLocalBdPhone(businessSettings.whatsapp)}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1">{children}</main>

      {/* Multi-Column Bengali Footer */}
      <footer
        className={`mt-16 border-t ${
          themeSettings.footerStyle === 'forest'
            ? 'bg-[#064F08] text-white border-[#064F08]'
            : 'bg-[#F5F0E4] text-[#202820] border-[#E6E9DF]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <div className="inline-block bg-white/95 rounded-xl px-3 py-2 mb-4">
              <img
                src={themeSettings.logoDarkUrl}
                alt="জারাফ ফুড"
                className="h-9 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <p
              className={`text-sm leading-relaxed ${
                themeSettings.footerStyle === 'forest' ? 'text-white/85' : 'text-[#697568]'
              }`}
            >
              {businessSettings.footerDescription.includes('Pure honey')
                ? 'দেশের গ্রাম ও বাগান থেকে সরাসরি সংগৃহীত খাঁটি মধু, সুক্কারি খেজুর, পাটালি গুড়, গাওয়া ঘি ও বাছাইকৃত বাদাম পৌঁছে দিচ্ছি আপনার পরিবারের কাছে।'
                : businessSettings.footerDescription}
            </p>
            <div className="mt-4 flex items-center gap-4 text-xs font-medium">
              <a
                href={businessSettings.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-80"
              >
                ফেসবুক পেজ
              </a>
              <a
                href={`https://wa.me/${businessSettings.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-80"
              >
                হোয়াটসঅ্যাপ সাপোর্ট
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">প্রয়োজনীয় লিংক</h3>
            <ul className="space-y-2.5 text-sm">
              {quickLinks.map((l) => (
                <li key={l.path}>
                  <Link
                    to={l.path}
                    className={`hover:underline ${
                      themeSettings.footerStyle === 'forest' ? 'text-white/80' : 'text-[#697568]'
                    }`}
                  >
                    {getBengaliNavLabel(l.path, l.label, l.labelBn)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">গ্রাহক সেবা</h3>
            <ul className="space-y-2.5 text-sm">
              {serviceLinks.map((l) => (
                <li key={l.path}>
                  <Link
                    to={l.path}
                    className={`hover:underline ${
                      themeSettings.footerStyle === 'forest' ? 'text-white/80' : 'text-[#697568]'
                    }`}
                  >
                    {getBengaliNavLabel(l.path, l.label, l.labelBn)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold mb-4">যোগাযোগ ও আপডেট</h3>
            <div
              className={`text-sm space-y-1.5 mb-4 ${
                themeSettings.footerStyle === 'forest' ? 'text-white/85' : 'text-[#697568]'
              }`}
            >
              <p>সাভার, ঢাকা, বাংলাদেশ</p>
              <p>ফোন ও হোয়াটসঅ্যাপ: {formatLocalBdPhone(businessSettings.whatsapp)}</p>
              <p>{businessSettings.email}</p>
            </div>
            <form onSubmit={handleNewsletter} className="flex gap-2">
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="আপনার ইমেইল লিখুন"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-white text-[#202820] border border-[#E6E9DF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#EAAF08] text-[#202820] hover:bg-[#F8D76B] whitespace-nowrap shrink-0"
              >
                {submittingNews ? '...' : 'যুক্ত হোন'}
              </button>
            </form>

            <div className="mt-4 text-xs opacity-85">
              <span>পেমেন্ট সুবিধা: শুধুমাত্র ক্যাশ অন ডেলিভারি</span>
            </div>
          </div>
        </div>

        <div
          className={`border-t py-4 px-4 sm:px-6 text-xs text-center ${
            themeSettings.footerStyle === 'forest'
              ? 'border-white/15 text-white/75'
              : 'border-[#E6E9DF] text-[#697568]'
          }`}
        >
          © ২০২৬ জারাফ ফুড (ZARAF FOOD)। সর্বস্বত্ব সংরক্ষিত।
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[58px] bg-[#FFFDF5]/95 backdrop-blur-md border-t border-[#E6E9DF] shadow-[0_-4px_16px_rgba(6,79,8,0.06)] grid grid-cols-5 items-center no-print"
      >
        <Link
          to="/"
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors ${
            pathname === '/' ? 'text-[#097308]' : 'text-[#697568]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>হোম</span>
        </Link>

        <Link
          to="/shop"
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors ${
            pathname.startsWith('/shop') || pathname.startsWith('/product')
              ? 'text-[#097308]'
              : 'text-[#697568]'
          }`}
        >
          <Store className="w-5 h-5" />
          <span>সব পণ্য</span>
        </Link>

        <Link
          to="/categories"
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors ${
            pathname.startsWith('/categories') ? 'text-[#097308]' : 'text-[#697568]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>ক্যাটাগরি</span>
        </Link>

        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold text-[#697568] hover:text-[#097308] transition-colors"
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#097308] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span>ব্যাগ</span>
        </button>

        <Link
          to={isAdmin ? '/admin' : '/account'}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors ${
            pathname.startsWith('/account') || pathname.startsWith('/admin')
              ? 'text-[#097308]'
              : 'text-[#697568]'
          }`}
        >
          {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <User className="w-5 h-5" />}
          <span>{isAdmin ? 'অ্যাডমিন' : 'অ্যাকাউন্ট'}</span>
        </Link>
      </nav>

      {/* Floating WhatsApp Support */}
      {businessSettings.showWhatsAppFloat && (
        <a
          href={`https://wa.me/${businessSettings.whatsapp.replace(/\D/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="হোয়াটসঅ্যাপে অর্ডার করুন"
          className="fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-30 inline-flex items-center gap-2 px-3.5 py-2.5 lg:px-4 lg:py-3 rounded-full bg-[#097308] text-white shadow-lg hover:bg-[#064F08] transition-transform hover:scale-105 text-xs font-semibold no-print"
        >
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">হোয়াটসঅ্যাপে অর্ডার</span>
        </a>
      )}

      {/* Toast Stack */}
      <div className="fixed bottom-20 left-4 lg:bottom-5 lg:left-5 z-50 flex flex-col gap-2 max-w-sm no-print">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white border border-[#E6E9DF] shadow-lg text-xs font-medium text-[#202820]"
            >
              {t.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#097308] shrink-0" />
              )}
              <span className="flex-1">{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-[#697568] hover:text-[#202820]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <CartDrawer />
      <SearchOverlay />
      <QuickViewModal />
    </div>
  );
};
