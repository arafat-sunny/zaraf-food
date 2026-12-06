import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../utils/bangladesh';

const RECENT_KEY = 'zaraf_recent_searches';
const POPULAR_SEARCHES = ['মধু', 'খেজুর', 'পাটালি গুড়', 'ঘি', 'কাঠবাদাম', 'কিশমিশ', 'আখের চিনি'];

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen, products, categories } = useStore();
  const [queryText, setQueryText] = useState('');
  const [debounced, setDebounced] = useState('');
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(queryText.trim().toLowerCase()), 180);
    return () => clearTimeout(t);
  }, [queryText]);

  const matchedProducts = useMemo(() => {
    if (!debounced) return [];
    return products
      .filter((p) => {
        const hay = [
          p.name,
          p.nameBn || '',
          p.sku,
          p.categoryName || '',
          ...(p.keywords || []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(debounced);
      })
      .slice(0, 8);
  }, [debounced, products]);

  const matchedCategories = useMemo(() => {
    if (!debounced) return [];
    return categories
      .filter(
        (c) =>
          c.name.toLowerCase().includes(debounced) ||
          (c.nameBn && c.nameBn.toLowerCase().includes(debounced))
      )
      .slice(0, 4);
  }, [categories, debounced]);

  if (!searchOpen) return null;

  const saveRecent = (term: string) => {
    if (!term.trim()) return;
    const next = [term.trim(), ...recent.filter((r) => r !== term.trim())].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-16 px-4 font-bengali"
        onClick={() => setSearchOpen(false)}
      >
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-2xl bg-[#FFFDF5] rounded-2xl border border-[#E6E9DF] shadow-xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-4 bg-white border-b border-[#E6E9DF] flex items-center gap-3">
            <Search className="w-5 h-5 text-[#697568]" />
            <input
              type="text"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="পণ্য খুঁজুন (যেমন: মধু, খেজুর, ঘি, পাটালি গুড়)..."
              className="flex-1 text-sm text-[#202820] placeholder:text-[#697568] focus:outline-none"
            />
            <button
              type="button"
              aria-label="অনুসন্ধান বন্ধ করুন"
              onClick={() => setSearchOpen(false)}
              className="p-1.5 rounded-lg hover:bg-[#F5F0E4] text-[#697568]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-[65vh] overflow-y-auto p-5 space-y-5">
            {!debounced && (
              <>
                {recent.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#697568] mb-2">সাম্প্রতিক খোঁজা</h3>
                    <div className="flex flex-wrap gap-2">
                      {recent.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQueryText(term)}
                          className="px-3 py-1.5 text-xs bg-white border border-[#E6E9DF] rounded-lg hover:border-[#097308]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <h3 className="text-xs font-semibold text-[#697568] mb-2">জনপ্রিয় সার্চ</h3>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setQueryText(term)}
                        className="px-3 py-1.5 text-xs bg-[#EEF5E9] text-[#064F08] font-medium rounded-lg hover:bg-[#097308] hover:text-white transition-colors"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {debounced && (
              <>
                {matchedCategories.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[#697568] mb-2">ক্যাটাগরি</h3>
                    <div className="flex flex-wrap gap-2">
                      {matchedCategories.map((c) => (
                        <Link
                          key={c.id}
                          to={`/shop?category=${encodeURIComponent(c.slug)}`}
                          onClick={() => {
                            saveRecent(queryText);
                            setSearchOpen(false);
                          }}
                          className="px-3 py-1.5 text-xs font-medium bg-white border border-[#E6E9DF] rounded-lg hover:border-[#097308]"
                        >
                          {c.nameBn || c.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-[#697568] mb-2">
                    পণ্য ({matchedProducts.length})
                  </h3>
                  {matchedProducts.length === 0 ? (
                    <div className="p-6 bg-white border border-[#E6E9DF] rounded-xl text-center">
                      <p className="text-sm text-[#202820] font-medium">কোনো পণ্য পাওয়া যায়নি।</p>
                      <p className="text-xs text-[#697568] mt-1">
                        মধু, খেজুর, ঘি, পাটালি গুড় বা কিশমিশ লিখে আবার খুঁজুন।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {matchedProducts.map((p) => (
                        <Link
                          key={p.id}
                          to={`/product/${p.slug}`}
                          onClick={() => {
                            saveRecent(queryText);
                            setSearchOpen(false);
                          }}
                          className="flex items-center justify-between gap-3 p-2.5 bg-white border border-[#E6E9DF] rounded-xl hover:border-[#097308] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.images[0]}
                              alt={p.nameBn || p.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-lg object-cover bg-[#F5F0E4] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#202820] truncate">
                                {p.nameBn || p.name}
                              </p>
                              <p className="text-xs text-[#697568] truncate">
                                কোড: {p.sku}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-[#097308] tabular-nums">
                              {formatBDT(p.salePrice ?? p.regularPrice)}
                            </span>
                            <ArrowRight className="w-4 h-4 text-[#697568]" />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
