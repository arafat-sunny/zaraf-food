import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBDT } from '../utils/bangladesh';

export const CartDrawer: React.FC = () => {
  const { cart, cartDrawerOpen, setCartDrawerOpen, updateCartQuantity, removeFromCart } = useStore();

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItems = cart.reduce((a, i) => a + i.quantity, 0);

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/45 flex justify-end font-bengali"
          onClick={() => setCartDrawerOpen(false)}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="w-full max-w-md bg-[#FFFDF5] h-full flex flex-col border-l border-[#E6E9DF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-white border-b border-[#E6E9DF] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#097308]" />
                <h2 className="text-lg font-bold text-[#202820]">
                  আপনার ব্যাগ ({totalItems})
                </h2>
              </div>
              <button
                type="button"
                aria-label="ব্যাগ বন্ধ করুন"
                onClick={() => setCartDrawerOpen(false)}
                className="p-2 rounded-lg hover:bg-[#F5F0E4] text-[#697568]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16">
                  <ShoppingBag className="w-12 h-12 mx-auto text-[#697568]/40 mb-3" />
                  <p className="text-sm font-semibold text-[#202820]">আপনার ব্যাগটি এখন খালি</p>
                  <p className="text-xs text-[#697568] mt-1">
                    খাঁটি মধু, সুক্কারি খেজুর, ঘি ও পাটালি গুড় দেখুন।
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setCartDrawerOpen(false)}
                    className="inline-block mt-5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#097308] text-white hover:bg-[#064F08]"
                  >
                    সব পণ্য দেখুন
                  </Link>
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.productId}_${item.variationId || 'base'}`}
                    className="bg-white border border-[#E6E9DF] rounded-xl p-3 flex gap-3"
                  >
                    <img
                      src={item.image}
                      alt={item.nameBn || item.name}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-lg object-cover bg-[#F5F0E4] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#202820] truncate">
                            {item.nameBn || item.name}
                          </h3>
                          {item.variationLabel && (
                            <p className="text-xs text-[#697568]">{item.variationLabel}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label="পণ্য বাদ দিন"
                          onClick={() => removeFromCart(item.productId, item.variationId)}
                          className="p-1 text-[#697568] hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-[#E6E9DF] rounded-lg">
                          <button
                            type="button"
                            aria-label="পরিমাণ কমান"
                            onClick={() => updateCartQuantity(item.productId, item.variationId, -1)}
                            className="p-1.5 hover:bg-[#F5F0E4]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="পরিমাণ বাড়ান"
                            onClick={() => updateCartQuantity(item.productId, item.variationId, 1)}
                            className="p-1.5 hover:bg-[#F5F0E4]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-[#202820] tabular-nums">
                          {formatBDT(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 bg-white border-t border-[#E6E9DF] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#697568]">মোট পণ্যের দাম</span>
                  <span className="text-lg font-bold text-[#202820] tabular-nums">
                    {formatBDT(subtotal)}
                  </span>
                </div>
                <p className="text-xs text-[#697568]">
                  ডেলিভারি চার্জ: ঢাকা সিটির ভেতরে ৬০ টাকা, ঢাকা সিটির বাইরে ১২০ টাকা।
                </p>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <Link
                    to="/cart"
                    onClick={() => setCartDrawerOpen(false)}
                    className="py-2.5 px-4 text-center text-sm font-semibold rounded-lg border border-[#E6E9DF] text-[#202820] hover:bg-[#F5F0E4]"
                  >
                    ব্যাগ দেখুন
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartDrawerOpen(false)}
                    className="py-2.5 px-4 text-center text-sm font-semibold rounded-lg bg-[#097308] text-white hover:bg-[#064F08]"
                  >
                    অর্ডার করুন
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
