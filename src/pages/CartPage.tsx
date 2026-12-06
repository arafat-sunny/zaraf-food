import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { validateCouponCode } from '../services/firestoreService';
import {
  formatBDT,
  getSimpleDeliveryCharge,
} from '../utils/bangladesh';
import { SeoHead } from '../components/SeoHead';

export const CartPage: React.FC = () => {
  const {
    cart,
    updateCartQuantity,
    removeFromCart,
    shippingZones,
    couponCode,
    setCouponCode,
    pushToast,
  } = useStore();

  const [couponInput, setCouponInput] = useState(couponCode);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponFreeShip, setCouponFreeShip] = useState(false);
  const [couponMsg, setCouponMsg] = useState('');
  const [estArea, setEstArea] = useState<'inside_dhaka' | 'outside_dhaka'>('inside_dhaka');

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryEst = getSimpleDeliveryCharge(estArea, shippingZones);
  const deliveryFee = couponFreeShip ? 0 : deliveryEst.charge;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await validateCouponCode(couponInput, subtotal, cart);
    setCouponMsg(res.message);
    if (res.valid) {
      setCouponCode(couponInput.trim().toUpperCase());
      setDiscountAmount(res.discountAmount);
      setCouponFreeShip(res.freeShipping);
      pushToast('success', 'কুপন কোড সফলভাবে যুক্ত হয়েছে।');
    } else {
      setDiscountAmount(0);
      setCouponFreeShip(false);
      pushToast('error', 'এই কুপন কোডটি সঠিক নয় বা মেয়াদ শেষ।');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 font-bengali">
      <SeoHead
        title="আপনার ব্যাগ — জারাফ ফুড"
        description="আপনার পছন্দের পণ্যগুলো দেখুন এবং সহজে অর্ডার করুন।"
      />

      <h1 className="text-3xl font-bold text-[#202820] mb-8">আপনার ব্যাগ</h1>

      {cart.length === 0 ? (
        <div className="bg-white border border-[#E6E9DF] rounded-2xl p-14 text-center">
          <ShoppingBag className="w-12 h-12 mx-auto text-[#697568]/40 mb-3" />
          <p className="text-base font-semibold text-[#202820]">আপনার ব্যাগটি এখন খালি</p>
          <Link
            to="/shop"
            className="inline-block mt-5 px-6 py-2.5 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08]"
          >
            কেনাকাটা শুরু করুন
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={`${item.productId}_${item.variationId || 'base'}`}
                className="bg-white border border-[#E6E9DF] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.image}
                    alt={item.nameBn || item.name}
                    className="w-20 h-20 rounded-xl object-cover bg-[#F5F0E4] shrink-0"
                  />
                  <div>
                    <h2 className="text-sm font-bold text-[#202820]">{item.nameBn || item.name}</h2>
                    <p className="text-xs text-[#697568]">
                      {item.variationLabel || 'স্ট্যান্ডার্ড'} · কোড: {item.sku}
                    </p>
                    <p className="text-sm font-bold text-[#097308] mt-1 tabular-nums">
                      {formatBDT(item.price)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="inline-flex items-center border border-[#E6E9DF] rounded-lg">
                    <button
                      type="button"
                      aria-label="পরিমাণ কমান"
                      onClick={() => updateCartQuantity(item.productId, item.variationId, -1)}
                      className="p-2 hover:bg-[#F5F0E4]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-semibold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="পরিমাণ বাড়ান"
                      onClick={() => updateCartQuantity(item.productId, item.variationId, 1)}
                      className="p-2 hover:bg-[#F5F0E4]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-sm font-bold text-[#202820] min-w-[72px] text-right tabular-nums">
                    {formatBDT(item.price * item.quantity)}
                  </span>
                  <button
                    type="button"
                    aria-label="বাদ দিন"
                    onClick={() => removeFromCart(item.productId, item.variationId)}
                    className="p-2 text-[#697568] hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E6E9DF] rounded-2xl p-6 space-y-5">
              <h2 className="text-xl font-bold text-[#202820]">হিসাবের বিবরণ</h2>

              <div className="p-3.5 bg-[#FFFDF5] border border-[#E6E9DF] rounded-xl space-y-2.5">
                <p className="text-xs font-semibold text-[#202820]">ডেলিভারি এলাকা অনুযায়ী খরচ</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEstArea('inside_dhaka')}
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      estArea === 'inside_dhaka'
                        ? 'bg-[#EEF5E9] border-[#097308] text-[#064F08]'
                        : 'bg-white border-[#E6E9DF] text-[#697568]'
                    }`}
                  >
                    ঢাকা সিটি (৳৬০)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEstArea('outside_dhaka')}
                    className={`px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      estArea === 'outside_dhaka'
                        ? 'bg-[#EEF5E9] border-[#097308] text-[#064F08]'
                        : 'bg-white border-[#E6E9DF] text-[#697568]'
                    }`}
                  >
                    ঢাকার বাইরে (৳১২০)
                  </button>
                </div>
                <p className="text-[11px] text-[#697568]">
                  সম্ভাব্য ডেলিভারি সময়: {deliveryEst.estimatedDays}
                </p>
              </div>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#697568] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="কুপন কোড থাকলে লিখুন"
                      className="w-full pl-8 pr-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#EEF5E9] text-[#064F08] hover:bg-[#097308] hover:text-white transition-colors"
                  >
                    ব্যবহার করুন
                  </button>
                </div>
                {couponMsg && <p className="text-xs text-[#097308]">{couponMsg}</p>}
              </form>

              <div className="space-y-2 pt-3 border-t border-[#E6E9DF] text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#697568]">মোট পণ্যের দাম</span>
                  <span className="font-medium">{formatBDT(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#097308]">
                    <span>ছাড়</span>
                    <span>-{formatBDT(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#697568]">ডেলিভারি চার্জ</span>
                  <span>{deliveryFee === 0 ? 'ফ্রি' : formatBDT(deliveryFee)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E6E9DF] text-base font-bold text-[#202820]">
                  <span>সর্বমোট বিল</span>
                  <span>{formatBDT(total)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="block w-full py-3 px-5 text-center text-sm font-bold rounded-xl bg-[#097308] text-white hover:bg-[#064F08] transition-colors"
              >
                অর্ডার করতে এগিয়ে যান
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
