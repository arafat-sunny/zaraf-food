import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

const PAGE_SIZE = 12;

export const ShopPage: React.FC = () => {
  const { products, categories, loadingStorefront, themeSettings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const mobileProductGridClass =
    (themeSettings.mobileProductColumns ?? 2) === 1
      ? 'grid-cols-1 gap-6'
      : 'grid-cols-2 gap-3 sm:gap-6';

  const initialCat = searchParams.get('category') || 'all';
  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [searchTerm, setSearchTerm] = useState('');
  const [maxPrice, setMaxPrice] = useState<number>(5000);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [selectedType, setSelectedType] = useState('all');
  const [sortBy, setSortBy] = useState('latest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const c = searchParams.get('category');
    if (c) setSelectedCategory(c);
  }, [searchParams]);

  const productTypes = useMemo(() => {
    const types = new Set<string>();
    products.forEach((p) => {
      if (p.productType) types.add(p.productType);
    });
    return Array.from(types);
  }, [products]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products
      .filter((p) => p.published && !p.archived)
      .filter((p) => {
        if (selectedCategory !== 'all') {
          const catObj = categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory);
          if (catObj && p.categoryId !== catObj.id) return false;
          if (!catObj && p.categoryId !== selectedCategory) return false;
        }
        const effPrice = p.salePrice ?? p.regularPrice;
        if (effPrice > maxPrice) return false;
        if (inStockOnly && p.stock <= 0) return false;
        if (discountedOnly && !(p.salePrice && p.salePrice < p.regularPrice)) return false;
        if (featuredOnly && !p.featured) return false;
        if (selectedType !== 'all' && p.productType !== selectedType) return false;
        if (q) {
          const hay = [p.name, p.nameBn || '', p.sku, p.categoryName || '', ...(p.keywords || [])]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = a.salePrice ?? a.regularPrice;
        const pb = b.salePrice ?? b.regularPrice;
        if (sortBy === 'price_asc') return pa - pb;
        if (sortBy === 'price_desc') return pb - pa;
        if (sortBy === 'best_selling') return (b.salesCount || 0) - (a.salesCount || 0);
        if (sortBy === 'top_rated') return (b.ratingAvg || 0) - (a.ratingAvg || 0);
        if (sortBy === 'popularity') return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
        return 0;
      });
  }, [
    categories,
    discountedOnly,
    featuredOnly,
    inStockOnly,
    maxPrice,
    products,
    searchTerm,
    selectedCategory,
    selectedType,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setSelectedCategory('all');
    setSearchTerm('');
    setMaxPrice(5000);
    setInStockOnly(false);
    setDiscountedOnly(false);
    setFeaturedOnly(false);
    setSelectedType('all');
    setSortBy('latest');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 font-bengali">
      <SeoHead
        title="সব পণ্য — জারাফ ফুড"
        description="খাঁটি মধু, সুক্কারি খেজুর, পাটালি গুড়, গাওয়া ঘি ও বাছাইকৃত বাদাম অনলাইনে অর্ডার করুন।"
      />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6E9DF]"
      >
        <div>
          <p className="text-xs font-semibold text-[#097308]">জারাফ ফুড পণ্যের তালিকা</p>
          <h1 className="text-3xl font-bold text-[#202820] mt-1">সকল খাঁটি খাবার</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#697568] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="পণ্য খুঁজুন (মধু, খেজুর, ঘি)..."
              className="pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E9DF] rounded-lg focus:outline-none focus:border-[#097308]"
            />
          </div>
          <select
            aria-label="পণ্য সাজান"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E6E9DF] rounded-lg focus:outline-none"
          >
            <option value="latest">নতুন পণ্য</option>
            <option value="popularity">জনপ্রিয়</option>
            <option value="best_selling">বেশি বিক্রিত</option>
            <option value="top_rated">সেরা রিভিউ</option>
            <option value="price_asc">দাম: কম থেকে বেশি</option>
            <option value="price_desc">দাম: বেশি থেকে কম</option>
          </select>
        </div>
      </motion.div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#202820]">
                <Filter className="w-4 h-4 text-[#097308]" />
                <span>বাছাই করুন</span>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs text-[#697568] hover:text-[#097308]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>সব মুছুন</span>
              </button>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[#202820] mb-2">ক্যাটাগরি</h3>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setPage(1);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-[#EEF5E9] text-[#064F08] font-semibold'
                      : 'text-[#697568] hover:bg-[#F5F0E4]'
                  }`}
                >
                  সকল ক্যাটাগরি
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setPage(1);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      selectedCategory === cat.slug || selectedCategory === cat.id
                        ? 'bg-[#EEF5E9] text-[#064F08] font-semibold'
                        : 'text-[#697568] hover:bg-[#F5F0E4]'
                    }`}
                  >
                    {cat.nameBn || cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#202820]">সর্বোচ্চ দাম</span>
                <span className="font-mono-num text-[#097308]">৳{maxPrice}</span>
              </div>
              <input
                type="range"
                min={200}
                max={5000}
                step={50}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(Number(e.target.value));
                  setPage(1);
                }}
                className="w-full accent-[#097308]"
              />
            </div>

            {productTypes.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#202820] mb-2">পণ্যের ধরন</h3>
                <select
                  value={selectedType}
                  onChange={(e) => {
                    setSelectedType(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-white border border-[#E6E9DF] rounded-lg"
                >
                  <option value="all">সকল ধরন</option>
                  {productTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#E6E9DF]">
              <label className="flex items-center gap-2 text-xs text-[#202820] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="accent-[#097308]"
                />
                <span>শুধু স্টকে থাকা পণ্য</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#202820] cursor-pointer">
                <input
                  type="checkbox"
                  checked={discountedOnly}
                  onChange={(e) => setDiscountedOnly(e.target.checked)}
                  className="accent-[#097308]"
                />
                <span>ছাড়কৃত পণ্য</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#202820] cursor-pointer">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => setFeaturedOnly(e.target.checked)}
                  className="accent-[#097308]"
                />
                <span>বিশেষ বাছাইকৃত</span>
              </label>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9">
          {loadingStorefront ? (
            <div className={`grid ${mobileProductGridClass} sm:grid-cols-2 lg:grid-cols-3`}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 bg-[#F5F0E4] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="bg-white border border-[#E6E9DF] rounded-2xl p-12 text-center">
              <p className="text-base font-semibold text-[#202820]">এই মুহূর্তে কোনো পণ্য মেলেনি</p>
              <p className="text-xs text-[#697568] mt-1">
                অনুগ্রহ করে ফিল্টার পরিবর্তন করুন বা সব পণ্য দেখুন।
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#097308] text-white"
              >
                সব পণ্য দেখান
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs text-[#697568] mb-4 tabular-nums">
                মোট {filtered.length}টি পণ্যের মধ্যে {paginated.length}টি দেখানো হচ্ছে
              </p>
              <div className={`grid ${mobileProductGridClass} sm:grid-cols-2 lg:grid-cols-3`}>
                {paginated.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPage(idx + 1)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        page === idx + 1
                          ? 'bg-[#097308] text-white border-[#097308]'
                          : 'bg-white text-[#202820] border-[#E6E9DF]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
