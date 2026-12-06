import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Package, Printer, Truck } from 'lucide-react';
import { fetchOrderTracking } from '../services/firestoreService';
import type { OrderTrackingSnapshot } from '../types/ecommerce';
import { formatBDT, formatDhakaDateTime } from '../utils/bangladesh';
import { SeoHead } from '../components/SeoHead';

export const OrderConfirmationPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const state = (location.state || {}) as { total?: number; paymentMethod?: string };
  const [tracking, setTracking] = useState<OrderTrackingSnapshot | null>(null);

  useEffect(() => {
    if (orderNumber) {
      void fetchOrderTracking(orderNumber).then(setTracking);
    }
  }, [orderNumber]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 font-bengali">
      <SeoHead
        title={`অর্ডার সম্পন্ন হয়েছে ${orderNumber || ''} — জারাফ ফুড`}
        description="জারাফ ফুডে আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে।"
      />
      <div className="bg-white border border-[#E6E9DF] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <CheckCircle2 className="w-14 h-14 text-[#097308] mx-auto mb-3" />
          <p className="text-xs font-semibold text-[#097308]">অর্ডার সফলভাবে গ্রহণ করা হয়েছে</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202820] mt-1">
            জারাফ ফুড থেকে কেনাকাটার জন্য ধন্যবাদ!
          </h1>
          <p className="text-sm text-[#697568] mt-2">
            আপনার অর্ডার নম্বর:{' '}
            <span className="font-mono-num font-bold text-[#202820]">{orderNumber}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FFFDF5] border border-[#E6E9DF] rounded-xl text-xs">
          <div>
            <span className="text-[#697568]">অর্ডারের অবস্থা</span>
            <p className="font-bold text-[#097308] mt-0.5">{tracking?.status || 'অপেক্ষমান (Pending)'}</p>
          </div>
          <div>
            <span className="text-[#697568]">পেমেন্ট মাধ্যম</span>
            <p className="font-semibold text-[#202820] mt-0.5">
              {state.paymentMethod === 'cod' || !state.paymentMethod ? 'ক্যাশ অন ডেলিভারি' : state.paymentMethod.toUpperCase()}
            </p>
          </div>
          {typeof state.total === 'number' && (
            <div>
              <span className="text-[#697568]">সর্বমোট বিল</span>
              <p className="font-bold text-[#202820] mt-0.5 tabular-nums">
                {formatBDT(state.total)}
              </p>
            </div>
          )}
        </div>

        {tracking?.statusHistory && (
          <div>
            <h2 className="text-sm font-bold text-[#202820] mb-3 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#097308]" />
              <span>অর্ডারের আপডেট</span>
            </h2>
            <div className="space-y-2.5">
              {tracking.statusHistory.map((h, i) => (
                <div key={i} className="flex items-start justify-between gap-4 text-xs border-b border-[#E6E9DF]/60 pb-2">
                  <div>
                    <p className="font-semibold text-[#202820]">{h.status}</p>
                    {h.note && <p className="text-[#697568]">{h.note}</p>}
                  </div>
                  <span className="text-[#697568] shrink-0">{formatDhakaDateTime(h.timestamp)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
          <Link
            to={`/track-order?order=${encodeURIComponent(orderNumber || '')}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08]"
          >
            <Truck className="w-4 h-4" />
            <span>অর্ডার ট্র্যাক করুন</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E6E9DF] text-[#202820] text-sm font-semibold hover:bg-[#F5F0E4]"
          >
            <Printer className="w-4 h-4" />
            <span>রসিদ প্রিন্ট করুন</span>
          </button>
          <Link
            to="/shop"
            className="px-5 py-2.5 rounded-xl border border-[#E6E9DF] text-[#202820] text-sm font-semibold hover:bg-[#F5F0E4]"
          >
            আরও পণ্য দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
};
