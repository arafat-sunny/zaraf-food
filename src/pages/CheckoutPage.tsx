import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import { CheckCircle2, Lock, MapPin, Phone, ShieldCheck, Truck, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  placeOrder,
  validateCouponCode,
} from '../services/firestoreService';
import {
  formatBDT,
  getSimpleDeliveryCharge,
  isValidBdPhone,
} from '../utils/bangladesh';
import { SeoHead } from '../components/SeoHead';

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, 'দয়া করে আপনার সম্পূর্ণ নাম লিখুন'),
  fullAddress: z.string().trim().min(5, 'দয়া করে আপনার সম্পূর্ণ ঠিকানা লিখুন'),
  phone: z
    .string()
    .trim()
    .refine(isValidBdPhone, 'সঠিক ১১ সংখ্যার মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)'),
  deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka']),
  paymentMethod: z.literal('cod'),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const CheckoutPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    user,
    shippingZones,
    paymentSettings,
    couponCode,
    clearCart,
    pushToast,
  } = useStore();

  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponFreeShip, setCouponFreeShip] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      customerName: user?.displayName || '',
      fullAddress: '',
      phone: '',
      deliveryArea: 'inside_dhaka',
      paymentMethod: 'cod',
    },
  });

  const selectedArea = watch('deliveryArea');

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  useEffect(() => {
    if (couponCode && subtotal > 0) {
      void validateCouponCode(couponCode, subtotal, cart).then((res) => {
        if (res.valid) {
          setDiscountAmount(res.discountAmount);
          setCouponFreeShip(res.freeShipping);
        }
      });
    }
  }, [cart, couponCode, subtotal]);

  const insideInfo = getSimpleDeliveryCharge('inside_dhaka', shippingZones);
  const outsideInfo = getSimpleDeliveryCharge('outside_dhaka', shippingZones);
  const activeDeliveryInfo = selectedArea === 'inside_dhaka' ? insideInfo : outsideInfo;
  const deliveryCharge = couponFreeShip ? 0 : activeDeliveryInfo.charge;
  const grandTotal = Math.max(0, subtotal - discountAmount + deliveryCharge);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center font-bengali">
        <h1 className="text-2xl font-bold text-[#202820]">আপনার ব্যাগটি এখন খালি</h1>
        <p className="text-sm text-[#697568] mt-2">
          অর্ডার করতে আগে আপনার পছন্দের পণ্য ব্যাগে যোগ করুন।
        </p>
        <Link
          to="/shop"
          className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08]"
        >
          সব পণ্য দেখুন
        </Link>
      </div>
    );
  }

  const onSubmit = async (values: CheckoutFormValues) => {
    setSubmitting(true);

    const division = values.deliveryArea === 'inside_dhaka' ? 'Dhaka' : 'Bangladesh';
    const district = values.deliveryArea === 'inside_dhaka' ? 'ঢাকা সিটি' : 'ঢাকা সিটির বাইরে';
    const upazila = values.deliveryArea === 'inside_dhaka' ? 'ঢাকা সিটি' : 'সারা বাংলাদেশ';

    try {

      const created = await placeOrder({
        userId: user?.emailVerified ? user.uid : null,
        isGuest: !user?.emailVerified,
        customerName: values.customerName,
        phone: values.phone,
        email: user?.email || '',
        division,
        district,
        upazila,
        fullAddress: values.fullAddress,
        items: cart,
        subtotal,
        discount: discountAmount,
        couponCode: couponCode || undefined,
        deliveryCharge,
        total: grandTotal,
        paymentMethod: 'cod',
      });
      clearCart();
      pushToast('success', `আপনার অর্ডার (${created.orderNumber}) সফলভাবে সম্পন্ন হয়েছে!`);
      navigate(`/order-confirmation/${created.orderNumber}`, {
        state: { orderNumber: created.orderNumber, total: grandTotal, paymentMethod: 'cod' },
      });
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'অর্ডার সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 font-bengali">
      <SeoHead
        title="অর্ডার ফর্ম (চেকআউট) — জারাফ ফুড"
        description="নাম, ঠিকানা, মোবাইল নাম্বার এবং ডেলিভারি এলাকা দিয়ে সহজে অর্ডার কনফার্ম করুন।"
      />

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[#E6E9DF]"
      >
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202820]">অর্ডার কনফার্ম করুন</h1>
          <p className="text-xs sm:text-sm text-[#697568] mt-1">
            কোনো অ্যাকাউন্ট ছাড়াই নিচের ৪টি তথ্য দিয়ে মাত্র ৩০ সেকেন্ডে অর্ডার করুন।
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#097308]">
          <Lock className="w-4 h-4" />
          <span>নিরাপদ ও সহজ অর্ডার ব্যবস্থা</span>
        </div>
      </motion.div>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E6E9DF] rounded-2xl p-5 sm:p-6 space-y-5">
            <h2 className="text-lg sm:text-xl font-bold text-[#202820]">
              ডেলিভারির তথ্য দিন
            </h2>

            {/* 1. সম্পূর্ণ নাম */}
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-[#202820] mb-1.5">
                <User className="w-4 h-4 text-[#097308]" />
                <span>সম্পূর্ণ নাম *</span>
              </label>
              <input
                {...register('customerName')}
                placeholder="আপনার সম্পূর্ণ নাম লিখুন (যেমন: মোঃ আব্দুল করিম)"
                className="w-full px-4 py-3 text-sm border border-[#E6E9DF] rounded-xl focus:outline-none focus:border-[#097308]"
              />
              {errors.customerName && (
                <p className="text-xs text-red-600 mt-1">{errors.customerName.message}</p>
              )}
            </div>

            {/* 2. মোবাইল নাম্বার */}
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-[#202820] mb-1.5">
                <Phone className="w-4 h-4 text-[#097308]" />
                <span>মোবাইল নাম্বার *</span>
              </label>
              <input
                {...register('phone')}
                type="tel"
                placeholder="017XXXXXXXX"
                className="w-full px-4 py-3 text-sm border border-[#E6E9DF] rounded-xl focus:outline-none focus:border-[#097308]"
              />
              {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p>}
            </div>

            {/* 3. ঠিকানা */}
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-[#202820] mb-1.5">
                <MapPin className="w-4 h-4 text-[#097308]" />
                <span>সম্পূর্ণ ঠিকানা *</span>
              </label>
              <textarea
                rows={3}
                {...register('fullAddress')}
                placeholder="বাসা/বাড়ি নং, গ্রাম/মহল্লা, রাস্তা, বাজার বা থানার নাম লিখুন..."
                className="w-full px-4 py-3 text-sm border border-[#E6E9DF] rounded-xl focus:outline-none focus:border-[#097308]"
              />
              {errors.fullAddress && (
                <p className="text-xs text-red-600 mt-1">{errors.fullAddress.message}</p>
              )}
            </div>

            {/* 4. ঢাকা সিটির ভেতরে নাকি ঢাকা সিটির বাইরে */}
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-[#202820] mb-2">
                <Truck className="w-4 h-4 text-[#097308]" />
                <span>ডেলিভারি এলাকা বেছে নিন *</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setValue('deliveryArea', 'inside_dhaka')}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    selectedArea === 'inside_dhaka'
                      ? 'border-[#097308] bg-[#EEF5E9] ring-1 ring-[#097308]'
                      : 'border-[#E6E9DF] bg-white hover:border-[#097308]/60'
                  }`}
                >
                  <input
                    type="radio"
                    value="inside_dhaka"
                    checked={selectedArea === 'inside_dhaka'}
                    onChange={() => setValue('deliveryArea', 'inside_dhaka')}
                    className="mt-1 accent-[#097308]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#202820]">ঢাকা সিটির ভেতরে</span>
                      <span className="text-sm font-bold text-[#097308] tabular-nums">
                        {formatBDT(insideInfo.charge)}
                      </span>
                    </div>
                    <p className="text-xs text-[#697568] mt-1">
                      ডেলিভারি চার্জ {insideInfo.charge} টাকা · সময় {insideInfo.estimatedDays}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setValue('deliveryArea', 'outside_dhaka')}
                  className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    selectedArea === 'outside_dhaka'
                      ? 'border-[#097308] bg-[#EEF5E9] ring-1 ring-[#097308]'
                      : 'border-[#E6E9DF] bg-white hover:border-[#097308]/60'
                  }`}
                >
                  <input
                    type="radio"
                    value="outside_dhaka"
                    checked={selectedArea === 'outside_dhaka'}
                    onChange={() => setValue('deliveryArea', 'outside_dhaka')}
                    className="mt-1 accent-[#097308]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#202820]">ঢাকা সিটির বাইরে</span>
                      <span className="text-sm font-bold text-[#097308] tabular-nums">
                        {formatBDT(outsideInfo.charge)}
                      </span>
                    </div>
                    <p className="text-xs text-[#697568] mt-1">
                      ডেলিভারি চার্জ {outsideInfo.charge} টাকা · সময় {outsideInfo.estimatedDays}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* পেমেন্ট পদ্ধতি (শুধুমাত্র ক্যাশ অন ডেলিভারি) */}
          <div className="bg-white border border-[#E6E9DF] rounded-2xl p-5 sm:p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#202820]">টাকা পরিশোধের মাধ্যম</h2>

            <label className="flex items-start gap-3 p-4 rounded-xl border border-[#097308] bg-[#EEF5E9]/70 cursor-pointer">
              <input
                type="radio"
                value="cod"
                checked
                {...register('paymentMethod')}
                className="mt-1 accent-[#097308]"
              />
              <div>
                <p className="text-sm font-bold text-[#202820]">
                  ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা দিন)
                </p>
                <p className="text-xs text-[#697568] mt-0.5">
                  {paymentSettings.codInstructions ||
                    'আগে কোনো টাকা দিতে হবে না। পণ্য হাতে পেয়ে দেখে ডেলিভারি ম্যানকে টাকা পরিশোধ করুন।'}
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Summary Column */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#E6E9DF] rounded-2xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="text-xl font-bold text-[#202820]">অর্ডারের বিবরণ</h2>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.productId}_${item.variationId || 'base'}`}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image}
                      alt={item.nameBn || item.name}
                      className="w-12 h-12 rounded-lg object-cover bg-[#F5F0E4] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#202820] truncate">
                        {item.nameBn || item.name}
                      </p>
                      <p className="text-xs text-[#697568]">
                        {item.variationLabel || 'স্ট্যান্ডার্ড'} × {item.quantity}টি
                      </p>
                    </div>
                  </div>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatBDT(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E6E9DF] text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#697568]">মোট পণ্যের দাম</span>
                <span className="font-medium">{formatBDT(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#097308]">
                  <span>কুপন ছাড় ({couponCode})</span>
                  <span>-{formatBDT(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#697568]">
                  ডেলিভারি চার্জ ({activeDeliveryInfo.label})
                </span>
                <span className="font-medium">
                  {deliveryCharge === 0 ? 'ফ্রি' : formatBDT(deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E6E9DF] text-lg font-bold text-[#202820]">
                <span>সর্বমোট বিল</span>
                <span className="text-[#097308]">{formatBDT(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-[#097308] text-white text-sm sm:text-base font-bold hover:bg-[#064F08] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {submitting
                  ? 'অর্ডার জমা হচ্ছে...'
                  : `অর্ডার কনফার্ম করুন · ${formatBDT(grandTotal)}`}
              </span>
            </button>

            <div className="flex items-center gap-2 text-xs text-[#697568]">
              <ShieldCheck className="w-4 h-4 text-[#097308] shrink-0" />
              <span>
                অর্ডার করার পরপরই অর্ডার নম্বর পাবেন এবং পার্সেলের অবস্থা দেখতে পারবেন।
              </span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
