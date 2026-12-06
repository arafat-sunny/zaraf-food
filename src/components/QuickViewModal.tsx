import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, X, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../utils/bangladesh';

export const QuickViewModal: React.FC = () => {
  const navigate = useNavigate();
  const { quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  const [selectedVarIdx, setSelectedVarIdx] = useState(0);
  const [qty, setQty] = useState(1);

  if (!quickViewProduct) return null;

  const variations = quickViewProduct.variations || [];
  const activeVar = variations[selectedVarIdx];
  const price = activeVar
    ? activeVar.salePrice ?? activeVar.regularPrice
    : quickViewProduct.salePrice ?? quickViewProduct.regularPrice;
  const regPrice = activeVar ? activeVar.regularPrice : quickViewProduct.regularPrice;
  const stock = activeVar ? activeVar.stock : quickViewProduct.stock;
  const displayName = quickViewProduct.nameBn || quickViewProduct.name;

  const handleAction = (buyNow: boolean) => {
    if (stock <= 0) return;
    addToCart(
      {
        productId: quickViewProduct.id,
        variationId: activeVar?.id,
        variationLabel: activeVar?.label,
        sku: activeVar?.sku || quickViewProduct.sku,
        name: quickViewProduct.name,
        nameBn: quickViewProduct.nameBn,
        image: activeVar?.imageUrl || quickViewProduct.images[0] || '',
        price,
        regularPrice: regPrice,
        quantity: qty,
        weightGrams: activeVar?.weightGrams || quickViewProduct.weightGrams || 500,
        categoryId: quickViewProduct.categoryId,
      },
      buyNow ? { openDrawer: false, silent: true } : { openDrawer: true }
    );
    setQuickViewProduct(null);
    setQty(1);
    setSelectedVarIdx(0);
    if (buyNow) navigate('/checkout');
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 font-bengali"
        onClick={() => setQuickViewProduct(null)}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-2xl border border-[#E6E9DF] max-w-2xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-[#F5F0E4] aspect-square md:aspect-auto">
            <img
              src={activeVar?.imageUrl || quickViewProduct.images[0]}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs text-[#697568]">
                  কোড: {activeVar?.sku || quickViewProduct.sku} ·{' '}
                  {stock > 0 ? 'স্টকে আছে' : 'স্টক শেষ'}
                </div>
                <button
                  type="button"
                  aria-label="বন্ধ করুন"
                  onClick={() => setQuickViewProduct(null)}
                  className="p-1.5 rounded-lg hover:bg-[#F5F0E4] text-[#697568]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <h2 className="text-xl font-bold text-[#202820] mt-2">{displayName}</h2>

              <div className="flex items-baseline gap-2.5 mt-3 tabular-nums">
                <span className="text-2xl font-bold text-[#097308]">{formatBDT(price)}</span>
                {price < regPrice && (
                  <span className="text-sm text-[#697568] line-through">{formatBDT(regPrice)}</span>
                )}
              </div>
              {quickViewProduct.shortDescription && (
                <p className="text-sm text-[#697568] mt-3 leading-relaxed">
                  {quickViewProduct.shortDescription}
                </p>
              )}

              {variations.length > 0 && (
                <div className="mt-4">
                  <span className="block text-xs font-semibold text-[#202820] mb-2">ওজন / প্যাক বেছে নিন</span>
                  <div className="flex flex-wrap gap-2">
                    {variations.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVarIdx(idx)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          selectedVarIdx === idx
                            ? 'bg-[#097308] text-white border-[#097308]'
                            : 'bg-white text-[#202820] border-[#E6E9DF] hover:border-[#097308]'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E6E9DF]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#202820]">পরিমাণ:</span>
                <div className="inline-flex items-center border border-[#E6E9DF] rounded-lg">
                  <button
                    type="button"
                    aria-label="পরিমাণ কমান"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-2 text-[#202820] hover:bg-[#F5F0E4]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-sm font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    aria-label="পরিমাণ বাড়ান"
                    onClick={() => setQty((q) => Math.min(stock || 99, q + 1))}
                    className="p-2 text-[#202820] hover:bg-[#F5F0E4]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={stock <= 0}
                  onClick={() => handleAction(false)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold rounded-lg border border-[#097308] bg-[#EEF5E9] text-[#064F08] hover:bg-[#097308] hover:text-white disabled:opacity-50 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>ব্যাগে যোগ করুন</span>
                </button>
                <button
                  type="button"
                  disabled={stock <= 0}
                  onClick={() => handleAction(true)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-bold rounded-lg bg-[#097308] text-white hover:bg-[#064F08] disabled:opacity-50 transition-colors"
                >
                  <Zap className="w-4 h-4" />
                  <span>কিনুন</span>
                </button>
              </div>

              <Link
                to={`/product/${quickViewProduct.slug}`}
                onClick={() => setQuickViewProduct(null)}
                className="block text-center text-xs font-medium text-[#097308] hover:underline"
              >
                পণ্যের বিস্তারিত দেখুন →
              </Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
