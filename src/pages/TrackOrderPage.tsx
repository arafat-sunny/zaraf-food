import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Search, Truck } from 'lucide-react';
import { fetchOrderTracking } from '../services/firestoreService';
import type { OrderTrackingSnapshot } from '../types/ecommerce';
import { formatDhakaDateTime } from '../utils/bangladesh';
import { SeoHead } from '../components/SeoHead';

export const TrackOrderPage: React.FC = () => {
  const [params] = useSearchParams();
  const initialOrder = params.get('order') || '';
  const [orderInput, setOrderInput] = useState(initialOrder);
  const [tracking, setTracking] = useState<OrderTrackingSnapshot | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const performLookup = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetchOrderTracking(code);
      setTracking(res);
    } catch {
      setTracking(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder) {
      void performLookup(initialOrder);
    }
  }, [initialOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderInput);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 font-bengali">
      <SeoHead
        title="অর্ডার ট্র্যাক করুন — জারাফ ফুড"
        description="আপনার জারাফ ফুডের অর্ডারটি এখন কোথায় আছে তা সহজেই দেখুন।"
      />

      <div className="text-center mb-8">
        <Truck className="w-10 h-10 text-[#097308] mx-auto mb-2" />
        <h1 className="text-3xl font-bold text-[#202820]">অর্ডার ট্র্যাক করুন</h1>
        <p className="text-sm text-[#697568] mt-1">
          আপনার অর্ডার নম্বর (যেমন: ZF-20261206-1234) লিখে পার্সেলের বর্তমান অবস্থা জানুন।
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 mb-8">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#697568] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            placeholder="অর্ডার নম্বর লিখুন (ZF-...)"
            className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-[#E6E9DF] rounded-xl focus:outline-none focus:border-[#097308]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08] whitespace-nowrap shrink-0"
        >
          {loading ? 'খোঁজা হচ্ছে...' : 'অবস্থা দেখুন'}
        </button>
      </form>

      {searched && !loading && !tracking && (
        <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 text-center">
          <p className="text-sm font-semibold text-[#202820]">“{orderInput}” নম্বরের কোনো অর্ডার পাওয়া যায়নি</p>
          <p className="text-xs text-[#697568] mt-1">
            দয়া করে সঠিক অর্ডার নম্বরটি লিখুন অথবা হোয়াটসঅ্যাপে যোগাযোগ করুন: 01797-968146।
          </p>
        </div>
      )}

      {tracking && (
        <div className="bg-white border border-[#E6E9DF] rounded-2xl p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E6E9DF] text-xs">
            <div>
              <span className="text-[#697568]">অর্ডার নম্বর</span>
              <p className="font-mono-num font-bold text-[#202820] mt-0.5">{tracking.orderNumber}</p>
            </div>
            <div>
              <span className="text-[#697568]">বর্তমান অবস্থা</span>
              <p className="font-bold text-[#097308] mt-0.5">{tracking.status}</p>
            </div>
            <div>
              <span className="text-[#697568]">ডেলিভারি এলাকা</span>
              <p className="font-semibold text-[#202820] mt-0.5">{tracking.district || 'বাংলাদেশ'}</p>
            </div>
            <div>
              <span className="text-[#697568]">কুরিয়ার তথ্য</span>
              <p className="font-semibold text-[#202820] mt-0.5">
                {tracking.courierProvider
                  ? `${tracking.courierProvider}${tracking.trackingId ? ` (${tracking.trackingId})` : ''}`
                  : 'প্রস্তুত হচ্ছে'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-[#202820]">অর্ডারের ধাপসমূহ</h2>
            {tracking.statusHistory.map((step, i) => (
              <div key={i} className="flex items-start gap-3 text-sm">
                {i === tracking.statusHistory.length - 1 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#097308] mt-0.5 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-[#697568] mt-0.5 shrink-0" />
                )}
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <p className="font-semibold text-[#202820]">{step.status}</p>
                    {step.note && <p className="text-xs text-[#697568]">{step.note}</p>}
                  </div>
                  <span className="text-xs text-[#697568]">{formatDhakaDateTime(step.timestamp)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
