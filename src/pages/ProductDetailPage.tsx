import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Flag, Heart, Minus, Plus, ShoppingBag, Star, Truck, Zap, ZoomIn } from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import {
  fetchApprovedProductReviews,
  fetchUserOrders,
  submitProductReview,
} from '../services/firestoreService';
import type { ProductReview } from '../types/ecommerce';
import { formatBDT, formatDhakaDateTime } from '../utils/bangladesh';
import { db } from '../lib/firebase';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    products,
    addToCart,
    wishlist,
    toggleWishlist,
    user,
    pushToast,
    themeSettings,
  } = useStore();

  const mobileProductGridClass =
    (themeSettings.mobileProductColumns ?? 2) === 1
      ? 'grid-cols-1 gap-6'
      : 'grid-cols-2 gap-3 sm:gap-6';

  const product = products.find((p) => p.slug === slug);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVarIdx, setSelectedVarIdx] = useState(0);
  const [qty, setQty] = useState(1);

  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [hasPurchased, setHasPurchased] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSelectedVarIdx(0);
    setQty(1);
    if (!product) return;
    void fetchApprovedProductReviews(product.id).then(setReviews);
    if (user?.emailVerified) {
      void fetchUserOrders(user.uid).then((orders) => {
        const bought = orders.some(
          (o) =>
            o.status === 'Delivered' &&
            o.items.some((i) => i.productId === product.id)
        );
        setHasPurchased(bought);
      });
    }
  }, [product, user]);

  const related = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.id !== product.id && p.published && !p.archived && p.categoryId === product.categoryId)
      .slice(0, 4);
  }, [product, products]);

  const bundleCompanion = useMemo(() => {
    if (!product) return null;
    return products.find((p) => p.id !== product.id && p.published && !p.archived && p.featured) || null;
  }, [product, products]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center font-bengali">
        <h1 className="text-2xl font-bold text-[#202820]">পণ্যটি খুঁজে পাওয়া যায়নি</h1>
        <Link to="/shop" className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-[#097308] text-white text-sm font-semibold">
          সব পণ্য দেখুন
        </Link>
      </div>
    );
  }

  const displayName = product.nameBn || product.name;
  const variations = product.variations || [];
  const activeVar = variations[selectedVarIdx];
  const price = activeVar
    ? activeVar.salePrice ?? activeVar.regularPrice
    : product.salePrice ?? product.regularPrice;
  const regPrice = activeVar ? activeVar.regularPrice : product.regularPrice;
  const stock = activeVar ? activeVar.stock : product.stock;
  const activeSku = activeVar?.sku || product.sku;
  const activeWeight = activeVar?.weightGrams || product.weightGrams || 500;
  const gallery = product.images.length > 0 ? product.images : [];
  const mainImage = activeVar?.imageUrl || gallery[selectedImageIdx] || gallery[0] || '';
  const isWished = wishlist.includes(product.id);

  const handleAdd = (goToCheckout = false) => {
    if (stock <= 0) return;
    addToCart(
      {
        productId: product.id,
        variationId: activeVar?.id,
        variationLabel: activeVar?.label,
        sku: activeSku,
        name: product.name,
        nameBn: product.nameBn,
        image: mainImage,
        price,
        regularPrice: regPrice,
        quantity: qty,
        weightGrams: activeWeight,
        categoryId: product.categoryId,
      },
      goToCheckout ? { openDrawer: false, silent: true } : { openDrawer: true }
    );
    if (goToCheckout) navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      pushToast('info', 'রিভিউ লিখতে দয়া করে আগে আপনার অ্যাকাউন্টে লগইন করুন।');
      return;
    }
    if (!commentInput.trim()) {
      pushToast('error', 'দয়া করে আপনার মতামত লিখুন।');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitProductReview({
        productId: product.id,
        userId: user.uid,
        authorName: user.displayName || user.email || 'ক্রেতা',
        rating: ratingInput,
        comment: commentInput,
        verifiedPurchase: hasPurchased,
      });
      setCommentInput('');
      pushToast('success', 'আপনার রিভিউ জমা হয়েছে। অনুমোদনের পর দেখা যাবে।');
    } catch {
      pushToast('error', 'রিভিউ জমা দেওয়া যায়নি।');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportReview = async (revId: string) => {
    if (!user?.emailVerified) {
      pushToast('info', 'রিপোর্ট করতে আগে লগইন করুন।');
      return;
    }
    try {
      await updateDoc(doc(db, 'productReviews', revId), {
        reported: true,
        updatedAt: serverTimestamp(),
      });
      pushToast('info', 'রিভিউটি যাচাইয়ের জন্য পাঠানো হয়েছে।');
    } catch {
      pushToast('error', 'এখন রিপোর্ট করা যাচ্ছে না।');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-14 font-bengali">
      <SeoHead
        title={product.seoTitle || `${displayName} — জারাফ ফুড`}
        description={product.seoDescription || product.shortDescription || displayName}
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: displayName,
          sku: activeSku,
          description: product.shortDescription || product.description,
          offers: {
            '@type': 'Offer',
            priceCurrency: 'BDT',
            price: String(price),
            availability: stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <nav className="text-xs text-[#697568] mb-6 flex items-center gap-2">
        <Link to="/" className="hover:text-[#097308]">হোম</Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[#097308]">সব পণ্য</Link>
        <span>/</span>
        <span className="text-[#202820] truncate">{displayName}</span>
      </nav>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[4/3] bg-[#F5F0E4] border border-[#E6E9DF] rounded-2xl overflow-hidden cursor-zoom-in"
          >
            <img
              src={mainImage}
              alt={displayName}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-transform duration-300 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-white/90 text-[11px] font-medium text-[#202820] flex items-center gap-1 border border-[#E6E9DF]">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>{zoomed ? 'ছোট করুন' : 'বড় করে দেখুন'}</span>
            </span>
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto">
              {gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setSelectedImageIdx(i);
                    setZoomed(false);
                  }}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 ${
                    selectedImageIdx === i ? 'border-[#097308]' : 'border-[#E6E9DF]'
                  }`}
                >
                  <img src={img} alt={`${displayName} ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Purchase Panel Right */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <p className="text-xs text-[#697568]">
              কোড: {activeSku} ·{' '}
              <span className={stock > 0 ? 'text-[#097308] font-semibold' : 'text-red-700 font-semibold'}>
                {stock > 0 ? `স্টকে আছে (${stock}টি)` : 'স্টক শেষ'}
              </span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#202820] mt-2">
              {displayName}
            </h1>

            <div className="mt-4 flex items-baseline gap-3 tabular-nums">
              <span className="text-3xl font-bold text-[#097308]">{formatBDT(price)}</span>
              {price < regPrice && (
                <>
                  <span className="text-base text-[#697568] line-through">{formatBDT(regPrice)}</span>
                  <span className="text-xs font-semibold text-[#097308]">
                    ছাড় {Math.round(((regPrice - price) / regPrice) * 100)}%
                  </span>
                </>
              )}
            </div>
          </div>

          {product.shortDescription && (
            <p className="text-sm text-[#697568] leading-relaxed">{product.shortDescription}</p>
          )}

          {variations.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-[#202820] mb-2">
                ওজন / প্যাক বেছে নিন
              </span>
              <div className="flex flex-wrap gap-2.5">
                {variations.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVarIdx(idx)}
                    className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                      selectedVarIdx === idx
                        ? 'bg-[#097308] text-white border-[#097308]'
                        : 'bg-white text-[#202820] border-[#E6E9DF] hover:border-[#097308]'
                    }`}
                  >
                    {v.label} — {formatBDT(v.salePrice ?? v.regularPrice)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#E6E9DF] bg-white rounded-xl">
              <button
                type="button"
                aria-label="পরিমাণ কমান"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-3 hover:bg-[#F5F0E4]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-semibold tabular-nums">{qty}</span>
              <button
                type="button"
                aria-label="পরিমাণ বাড়ান"
                onClick={() => setQty((q) => Math.min(stock || 99, q + 1))}
                className="p-3 hover:bg-[#F5F0E4]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={stock <= 0}
              onClick={() => handleAdd(false)}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#097308] bg-[#EEF5E9] text-[#064F08] text-sm font-semibold hover:bg-[#097308] hover:text-white disabled:opacity-50 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>ব্যাগে যোগ করুন</span>
            </button>

            <button
              type="button"
              disabled={stock <= 0}
              onClick={() => handleAdd(true)}
              className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#097308] text-white text-sm font-bold hover:bg-[#064F08] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Zap className="w-4 h-4" />
              <span>কিনুন</span>
            </button>

            <button
              type="button"
              aria-label="পছন্দের তালিকায় রাখুন"
              onClick={() => toggleWishlist(product.id)}
              className={`p-3 rounded-xl border transition-colors ${
                isWished
                  ? 'bg-[#EEF5E9] border-[#097308] text-[#097308]'
                  : 'bg-white border-[#E6E9DF] text-[#202820]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isWished ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="bg-white border border-[#E6E9DF] rounded-2xl p-5 space-y-4 text-sm">
            <div>
              <h2 className="font-bold text-[#202820] mb-1">পণ্যের বিবরণ</h2>
              <p className="text-xs sm:text-sm text-[#697568] leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
            {product.ingredients && (
              <div className="pt-3 border-t border-[#E6E9DF]">
                <h3 className="text-xs font-bold text-[#202820]">উপাদান</h3>
                <p className="text-xs text-[#697568] mt-1">{product.ingredients}</p>
              </div>
            )}
            {product.nutritionalInfo && (
              <div className="pt-3 border-t border-[#E6E9DF]">
                <h3 className="text-xs font-bold text-[#202820]">পুষ্টিগুণ</h3>
                <p className="text-xs text-[#697568] mt-1">{product.nutritionalInfo}</p>
              </div>
            )}
            {product.storageInstructions && (
              <div className="pt-3 border-t border-[#E6E9DF]">
                <h3 className="text-xs font-bold text-[#202820]">সংরক্ষণের নিয়ম</h3>
                <p className="text-xs text-[#697568] mt-1">{product.storageInstructions}</p>
              </div>
            )}
            <div className="pt-3 border-t border-[#E6E9DF]">
              <div className="flex items-center gap-2 text-xs font-bold text-[#202820] mb-2">
                <Truck className="w-4 h-4 text-[#097308]" />
                <span>ডেলিভারি চার্জ (সারা বাংলাদেশ)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#697568]">
                <div className="flex items-center justify-between bg-[#FFFDF5] px-3 py-2 rounded-lg border border-[#E6E9DF]">
                  <span>ঢাকা সিটির ভেতরে</span>
                  <span className="font-mono-num font-bold text-[#097308]">৳60</span>
                </div>
                <div className="flex items-center justify-between bg-[#FFFDF5] px-3 py-2 rounded-lg border border-[#E6E9DF]">
                  <span>ঢাকা সিটির বাইরে</span>
                  <span className="font-mono-num font-bold text-[#097308]">৳120</span>
                </div>
              </div>
            </div>
          </div>

          {bundleCompanion && (
            <div className="bg-[#EEF5E9] border border-[#E6E9DF] rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={bundleCompanion.images[0]}
                  alt={bundleCompanion.nameBn || bundleCompanion.name}
                  className="w-14 h-14 rounded-xl object-cover bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#064F08]">একসাথে নিতে পারেন</p>
                  <p className="text-sm font-bold text-[#202820] truncate">
                    {bundleCompanion.nameBn || bundleCompanion.name}
                  </p>
                  <p className="text-xs text-[#697568] tabular-nums">
                    {formatBDT(bundleCompanion.salePrice ?? bundleCompanion.regularPrice)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  addToCart({
                    productId: bundleCompanion.id,
                    sku: bundleCompanion.sku,
                    name: bundleCompanion.name,
                    nameBn: bundleCompanion.nameBn,
                    image: bundleCompanion.images[0] || '',
                    price: bundleCompanion.salePrice ?? bundleCompanion.regularPrice,
                    regularPrice: bundleCompanion.regularPrice,
                    quantity: 1,
                    weightGrams: bundleCompanion.weightGrams || 500,
                    categoryId: bundleCompanion.categoryId,
                  })
                }
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#097308] text-white hover:bg-[#064F08] whitespace-nowrap shrink-0"
              >
                + ব্যাগে যোগ করুন
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-16 pt-10 border-t border-[#E6E9DF] grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-2xl font-bold text-[#202820]">
            ক্রেতাদের মতামত ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="bg-white border border-[#E6E9DF] rounded-xl p-6 text-sm text-[#697568]">
              এখনো কোনো মতামত জমা পড়েনি। কেনাকাটার পর আপনার মতামত শেয়ার করতে পারেন।
            </div>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-[#202820]">
                    {rev.authorName}
                    {rev.verifiedPurchase && (
                      <span className="ml-2 text-xs font-medium text-[#097308]">· ভেরিফাইড ক্রেতা</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[#EAAF08]">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-[#202820] leading-relaxed">{rev.comment}</p>
                <div className="flex items-center justify-between text-xs text-[#697568] pt-1">
                  <span>{formatDhakaDateTime(rev.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => handleReportReview(rev.id)}
                    className="inline-flex items-center gap-1 hover:text-red-600"
                  >
                    <Flag className="w-3 h-3" />
                    <span>রিপোর্ট</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E6E9DF] rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#202820]">আপনার মতামত লিখুন</h3>
            {!user ? (
              <p className="text-xs text-[#697568]">
                মতামত জানাতে দয়া করে{' '}
                <Link to="/account" className="text-[#097308] underline font-semibold">
                  লগইন করুন
                </Link>
                ।
              </p>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#202820] mb-1">রেটিং</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRatingInput(n)}
                        className={`p-1.5 rounded ${n <= ratingInput ? 'text-[#EAAF08]' : 'text-[#E6E9DF]'}`}
                      >
                        <Star className="w-5 h-5 fill-current" />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#202820] mb-1">মতামত</label>
                  <textarea
                    rows={3}
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="পণ্য ও ডেলিভারি কেমন লেগেছে লিখুন..."
                    className="w-full px-3 py-2 text-sm border border-[#E6E9DF] rounded-xl focus:outline-none focus:border-[#097308]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08] disabled:opacity-50"
                >
                  {submittingReview ? 'জমা হচ্ছে...' : 'মতামত পাঠান'}
                </button>
              </>
            )}
          </form>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#E6E9DF]">
          <h2 className="text-2xl font-bold text-[#202820] mb-6">একই ধরনের আরও পণ্য</h2>
          <div className={`grid ${mobileProductGridClass} sm:grid-cols-2 lg:grid-cols-4`}>
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
