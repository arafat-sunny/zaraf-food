import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Heart, Leaf, ShoppingBag, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/ecommerce';
import { formatBDT } from '../utils/bangladesh';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const navigate = useNavigate();
  const { addToCart, wishlist, toggleWishlist, setQuickViewProduct, themeSettings, categories } = useStore();
  const [imgError, setImgError] = useState(false);

  const isWished = wishlist.includes(product.id);
  const firstVar = product.variations && product.variations.length > 0 ? product.variations[0] : undefined;
  const activePrice = firstVar
    ? firstVar.salePrice ?? firstVar.regularPrice
    : product.salePrice ?? product.regularPrice;
  const regularPrice = firstVar ? firstVar.regularPrice : product.regularPrice;
  const hasDiscount = activePrice < regularPrice;
  const discountPct = hasDiscount ? Math.round(((regularPrice - activePrice) / regularPrice) * 100) : 0;
  const effectiveStock = firstVar ? firstVar.stock : product.stock;
  const inStock = effectiveStock > 0;

  const matchedCat = categories.find((c) => c.id === product.categoryId);
  const categoryLabelBn = matchedCat?.nameBn || product.categoryName || 'খাঁটি খাবার';
  const displayName = product.nameBn || product.name;
  const isTwoColMobile = (themeSettings.mobileProductColumns ?? 2) === 2;

  const buildCartPayload = () => ({
    productId: product.id,
    variationId: firstVar?.id,
    variationLabel: firstVar?.label,
    sku: firstVar?.sku || product.sku,
    name: product.name,
    nameBn: product.nameBn,
    image: product.images[0] || '',
    price: activePrice,
    regularPrice,
    quantity: 1,
    weightGrams: firstVar?.weightGrams || product.weightGrams || 500,
    categoryId: product.categoryId,
  });

  const handleAddToBag = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addToCart(buildCartPayload(), { openDrawer: true });
  };

  const handleBuyNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    addToCart(buildCartPayload(), { openDrawer: false, silent: true });
    navigate('/checkout');
  };

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className="group bg-white border border-[#E6E9DF] flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-md font-bengali"
      style={{ borderRadius: `${themeSettings.borderRadius}px` }}
    >
      <Link to={`/product/${product.slug}`} className="relative block aspect-[4/3] bg-[#F5F0E4] overflow-hidden">
        {!imgError && product.images[0] ? (
          <img
            src={product.images[0]}
            alt={displayName}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#EEF5E9]">
            <Leaf className="w-8 h-8 text-[#097308]/60 mb-2" />
            <span className="text-xs font-medium text-[#202820]">{displayName}</span>
          </div>
        )}

        <div className={`absolute flex flex-col ${isTwoColMobile ? 'top-2 right-2 sm:top-3 sm:right-3 gap-1.5 sm:gap-2' : 'top-3 right-3 gap-2'}`}>
          <button
            type="button"
            aria-label={isWished ? 'পছন্দের তালিকা থেকে সরান' : 'পছন্দের তালিকায় রাখুন'}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`${isTwoColMobile ? 'w-7 h-7 sm:w-9 sm:h-9' : 'w-9 h-9'} rounded-full flex items-center justify-center border transition-colors ${
              isWished
                ? 'bg-[#097308] text-white border-[#097308]'
                : 'bg-white/95 text-[#202820] border-[#E6E9DF] hover:border-[#097308]'
            }`}
          >
            <Heart className={`${isTwoColMobile ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'} ${isWished ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            aria-label="এক নজরে দেখুন"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setQuickViewProduct(product);
            }}
            className={`${isTwoColMobile ? 'w-7 h-7 sm:w-9 sm:h-9' : 'w-9 h-9'} rounded-full bg-white/95 text-[#202820] border border-[#E6E9DF] hover:border-[#097308] flex items-center justify-center transition-colors`}
          >
            <Eye className={isTwoColMobile ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'} />
          </button>
        </div>
      </Link>

      <div className={`${isTwoColMobile ? 'p-2.5 sm:p-4 gap-2 sm:gap-3' : 'p-4 gap-3'} flex-1 flex flex-col justify-between`}>
        <div>
          <div className={`flex items-center flex-wrap gap-1 sm:gap-1.5 text-[#697568] mb-1 ${isTwoColMobile ? 'text-[10px] sm:text-xs' : 'text-xs'}`}>
            <span className="truncate">{categoryLabelBn}</span>
            {hasDiscount && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#097308]">ছাড় {discountPct}%</span>
              </>
            )}
            {!inStock && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-red-700">স্টক শেষ</span>
              </>
            )}
          </div>

          <Link to={`/product/${product.slug}`} className="block">
            <h3 className={`${isTwoColMobile ? 'text-xs sm:text-[15px]' : 'text-[15px]'} font-bold text-[#202820] leading-snug line-clamp-2 group-hover:text-[#097308] transition-colors`}>
              {displayName}
            </h3>
          </Link>
        </div>

        <div className="space-y-2 sm:space-y-2.5 pt-2 border-t border-[#E6E9DF]/80">
          <div className="flex items-baseline flex-wrap gap-1.5 sm:gap-2 tabular-nums">
            <span className={`${isTwoColMobile ? 'text-sm sm:text-base' : 'text-base'} font-bold text-[#097308]`}>
              {formatBDT(activePrice)}
            </span>
            {hasDiscount && (
              <span className={`${isTwoColMobile ? 'text-[10px] sm:text-xs' : 'text-xs'} text-[#697568] line-through`}>
                {formatBDT(regularPrice)}
              </span>
            )}
            {firstVar && (
              <span className={`${isTwoColMobile ? 'text-[10px] sm:text-xs' : 'text-xs'} text-[#697568]`}>
                / {firstVar.label}
              </span>
            )}
          </div>

          <div className={isTwoColMobile ? 'grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2' : 'grid grid-cols-2 gap-2'}>
            <button
              type="button"
              disabled={!inStock}
              onClick={handleAddToBag}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 sm:py-2.5 text-[11px] sm:text-xs font-semibold rounded-lg border border-[#097308] bg-[#EEF5E9] text-[#064F08] hover:bg-[#097308] hover:text-white disabled:border-[#E6E9DF] disabled:bg-[#F5F0E4] disabled:text-[#697568] transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>ব্যাগে যোগ করুন</span>
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={handleBuyNow}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 sm:py-2.5 text-[11px] sm:text-xs font-bold rounded-lg bg-[#097308] text-white hover:bg-[#064F08] disabled:bg-[#E6E9DF] disabled:text-[#697568] transition-colors whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>{inStock ? 'কিনুন' : 'স্টক শেষ'}</span>
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};
