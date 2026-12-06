import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Heart,
  LogOut,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { useStore } from '../context/StoreContext';
import {
  deleteUserAddress,
  fetchUserAddresses,
  fetchUserOrders,
  fetchUserReturns,
  saveUserAddress,
  submitReturnRequest,
  updateOwnProfile,
} from '../services/firestoreService';
import type {
  AppNotification,
  Order,
  ReturnRequest,
  UserAddress,
} from '../types/ecommerce';
import {
  BD_DIVISIONS,
  DHAKA_UPAZILAS,
  formatBDT,
  formatDhakaDateTime,
  formatLocalBdPhone,
} from '../utils/bangladesh';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SeoHead } from '../components/SeoHead';

export const CustomerAccountPage: React.FC = () => {
  const [params] = useSearchParams();
  const {
    user,
    authReady,
    userProfile,
    isAdmin,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendResetPassword,
    resendVerification,
    logout,
    products,
    wishlist,
    toggleWishlist,
    addToCart,
    pushToast,
  } = useStore();

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<'orders' | 'addresses' | 'wishlist' | 'returns' | 'notifications' | 'profile'>(
    (params.get('tab') as 'orders' | 'wishlist') || 'orders'
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);

  const [addrLabel, setAddrLabel] = useState('বাড়ি');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrDiv, setAddrDiv] = useState('Dhaka');
  const [addrDist, setAddrDist] = useState('Dhaka');
  const [addrUpazila, setAddrUpazila] = useState('Savar');
  const [addrStreet, setAddrStreet] = useState('');

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnType, setReturnType] = useState<'return' | 'refund'>('return');
  const [returnReason, setReturnReason] = useState('');

  useEffect(() => {
    const t = params.get('tab');
    if (t === 'wishlist') setTab('wishlist');
  }, [params]);

  useEffect(() => {
    if (userProfile) {
      setProfileName(userProfile.displayName || '');
      setProfilePhone(userProfile.phone || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    void fetchUserOrders(user.uid).then(setOrders);
    void fetchUserAddresses(user.uid).then(setAddresses);
    void fetchUserReturns(user.uid).then(setReturns);

    const qNotif = query(
      collection(db, 'notifications'),
      where('targetUserId', '==', user.uid),
      limit(30)
    );
    const unsub = onSnapshot(
      qNotif,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );
    return unsub;
  }, [authReady, user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await signInWithEmail(authEmail, authPass);
      } else if (authMode === 'register') {
        await registerWithEmail(authName, authEmail, authPass);
      } else {
        await sendResetPassword(authEmail);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'লগইন করা যায়নি।';
      setAuthError(msg);
      pushToast('error', msg);
    } finally {
      setAuthBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#697568] font-bengali">
        অ্যাকাউন্ট লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-14 font-bengali">
        <SeoHead
          title="লগইন বা নতুন অ্যাকাউন্ট — জারাফ ফুড"
          description="আপনার অর্ডার, ঠিকানা ও পছন্দের পণ্যের তালিকা দেখতে লগইন করুন।"
        />
        <div className="bg-white border border-[#E6E9DF] rounded-2xl p-7 space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-[#202820]">
              {authMode === 'login'
                ? 'ক্রেতা লগইন'
                : authMode === 'register'
                ? 'নতুন অ্যাকাউন্ট খুলুন'
                : 'পাসওয়ার্ড রিসেট করুন'}
            </h1>
            <p className="text-xs text-[#697568] mt-1">
              আপনার আগের অর্ডার, ঠিকানা ও পছন্দের পণ্য দেখতে লগইন করুন।
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setAuthError(null);
              void signInWithGoogle().catch((err) => {
                setAuthError(err instanceof Error ? err.message : 'গুগল দিয়ে লগইন করা যায়নি।');
              });
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-[#E6E9DF] bg-[#FFFDF5] hover:border-[#097308] text-sm font-semibold text-[#202820] transition-colors"
          >
            গুগল (Google) দিয়ে প্রবেশ করুন
          </button>

          <div className="relative text-center text-xs text-[#697568]">
            <span className="bg-white px-2 relative z-10">অথবা ইমেইল দিয়ে</span>
            <div className="absolute inset-x-0 top-1/2 border-t border-[#E6E9DF]" />
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === 'register' && (
              <input
                type="text"
                required
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder="আপনার সম্পূর্ণ নাম"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E9DF] rounded-xl"
              />
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="ইমেইল ঠিকানা"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E9DF] rounded-xl"
            />
            {authMode !== 'reset' && (
              <input
                type="password"
                required
                minLength={6}
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E9DF] rounded-xl"
              />
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08] disabled:opacity-50"
            >
              {authBusy
                ? 'অপেক্ষা করুন...'
                : authMode === 'login'
                ? 'লগইন করুন'
                : authMode === 'register'
                ? 'অ্যাকাউন্ট খুলুন'
                : 'রিসেট লিংক পাঠান'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-[#097308]">
            {authMode === 'login' ? (
              <>
                <button type="button" onClick={() => setAuthMode('register')} className="hover:underline">
                  নতুন অ্যাকাউন্ট খুলুন
                </button>
                <button type="button" onClick={() => setAuthMode('reset')} className="hover:underline">
                  পাসওয়ার্ড ভুলে গেছেন?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setAuthMode('login')} className="hover:underline">
                ← লগইনে ফিরে যান
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 font-bengali">
        <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-2xl font-bold text-[#202820]">আপনার ইমেইল যাচাই করুন</h1>
          <p className="text-sm text-[#697568]">
            আমরা <strong>{user.email}</strong> ঠিকানায় একটি যাচাই লিংক পাঠিয়েছি। ইমেইল যাচাই করে পেজটি রিলোড দিন।
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
            >
              আবার লিংক পাঠান
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl border border-[#E6E9DF] text-xs font-semibold"
            >
              লগআউট
            </button>
          </div>
        </div>
      </div>
    );
  }

  const wishedProducts = products.filter((p) => wishlist.includes(p.id));

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveUserAddress(user.uid, {
        label: addrLabel,
        recipientName: addrName,
        phone: addrPhone,
        division: addrDiv,
        district: addrDist,
        upazila: addrUpazila,
        streetAddress: addrStreet,
        isDefault: addresses.length === 0,
      });
      setAddrName('');
      setAddrPhone('');
      setAddrStreet('');
      const updated = await fetchUserAddresses(user.uid);
      setAddresses(updated);
      pushToast('success', 'ঠিকানা সংরক্ষিত হয়েছে।');
    } catch {
      pushToast('error', 'ঠিকানা সংরক্ষণ করা যায়নি।');
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ord = orders.find((o) => o.id === returnOrderId);
    if (!ord || !returnReason.trim()) return;
    try {
      await submitReturnRequest({
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        userId: user.uid,
        reason: returnReason,
        requestType: returnType,
        amount: ord.total,
      });
      setReturnReason('');
      setReturnOrderId('');
      setReturns(await fetchUserReturns(user.uid));
      pushToast('success', 'রিটার্ন / রিফান্ড অনুরোধ পাঠানো হয়েছে।');
    } catch {
      pushToast('error', 'অনুরোধ পাঠানো যায়নি।');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 font-bengali">
      <SeoHead
        title="আমার অ্যাকাউন্ট — জারাফ ফুড"
        description="আপনার অর্ডার, ঠিকানা এবং পছন্দের তালিকা দেখুন।"
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6E9DF]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202820]">
            স্বাগতম, {userProfile?.displayName || user.displayName || user.email}
          </h1>
          <p className="text-xs text-[#697568] mt-1">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EEF5E9] text-[#064F08] text-xs font-semibold"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>অ্যাডমিন প্যানেল</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E9DF] text-xs font-semibold text-[#202820] hover:bg-[#F5F0E4]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'orders', label: 'আমার অর্ডার', icon: Package },
          { id: 'addresses', label: 'ঠিকানাসমূহ', icon: MapPin },
          { id: 'wishlist', label: `পছন্দের তালিকা (${wishedProducts.length})`, icon: Heart },
          { id: 'returns', label: 'রিটার্ন ও রিফান্ড', icon: RotateCcw },
          { id: 'notifications', label: 'নোটিফিকেশন', icon: Bell },
          { id: 'profile', label: 'প্রোফাইল ও পাসওয়ার্ড', icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                tab === item.id
                  ? 'bg-[#097308] text-white border-[#097308]'
                  : 'bg-white text-[#202820] border-[#E6E9DF] hover:border-[#097308]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="bg-white border border-[#E6E9DF] rounded-2xl p-10 text-center">
                <p className="text-sm font-semibold text-[#202820]">আপনার কোনো অর্ডার এখনো নেই</p>
                <Link to="/shop" className="inline-block mt-4 px-5 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold">
                  কেনাকাটা শুরু করুন
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="bg-white border border-[#E6E9DF] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6E9DF]">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#202820]">{ord.orderNumber}</p>
                      <p className="text-xs text-[#697568]">{formatDhakaDateTime(ord.createdAt)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#097308]">{ord.status}</span>
                      <span className="text-sm font-bold tabular-nums">{formatBDT(ord.total)}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderForInvoice(ord)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#E6E9DF] rounded-lg hover:bg-[#F5F0E4]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>রসিদ</span>
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-[#697568] flex flex-wrap gap-4">
                    <span>পণ্য: {ord.items.map((i) => `${i.nameBn || i.name} ×${i.quantity}`).join(', ')}</span>
                    {ord.trackingId && (
                      <span className="text-[#202820] font-medium">
                        কুরিয়ার: {ord.courierProvider} ({ord.trackingId})
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}

            {selectedOrderForInvoice && (
              <div className="bg-white border-2 border-[#097308] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">রসিদ — {selectedOrderForInvoice.orderNumber}</h2>
                  <div className="flex gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#097308] text-white rounded-lg"
                    >
                      প্রিন্ট
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderForInvoice(null)}
                      className="px-3 py-1.5 text-xs border border-[#E6E9DF] rounded-lg"
                    >
                      বন্ধ করুন
                    </button>
                  </div>
                </div>
                <div className="text-xs space-y-1 text-[#697568]">
                  <p>ক্রেতা: {selectedOrderForInvoice.customerName}</p>
                  <p>মোবাইল: {formatLocalBdPhone(selectedOrderForInvoice.phone)}</p>
                  <p>ঠিকানা: {selectedOrderForInvoice.fullAddress}</p>
                </div>
                <div className="border-t border-[#E6E9DF] pt-3 space-y-1.5 text-xs tabular-nums">
                  {selectedOrderForInvoice.items.map((i, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>
                        {i.nameBn || i.name} ({i.variationLabel || 'স্ট্যান্ডার্ড'}) × {i.quantity}
                      </span>
                      <span>{formatBDT(i.price * i.quantity)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-[#E6E9DF] font-bold text-sm">
                    <span>সর্বমোট (ডেলিভারি {formatBDT(selectedOrderForInvoice.deliveryCharge)} সহ)</span>
                    <span>{formatBDT(selectedOrderForInvoice.total)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              {addresses.length === 0 ? (
                <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 text-sm text-[#697568]">
                  কোনো সংরক্ষিত ঠিকানা নেই।
                </div>
              ) : (
                addresses.map((a) => (
                  <div key={a.id} className="bg-white border border-[#E6E9DF] rounded-xl p-4 flex items-start justify-between gap-4">
                    <div className="text-xs space-y-1">
                      <p className="text-sm font-semibold text-[#202820]">
                        {a.label} · {a.recipientName}
                      </p>
                      <p className="text-[#697568]">{formatLocalBdPhone(a.phone)}</p>
                      <p className="text-[#202820]">
                        {a.streetAddress}, {a.upazila}, {a.district}, {a.division}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteUserAddress(a.id);
                        setAddresses(await fetchUserAddresses(user.uid));
                      }}
                      className="p-2 text-[#697568] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSaveAddress} className="lg:col-span-5 bg-white border border-[#E6E9DF] rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#202820]">নতুন ঠিকানা যোগ করুন</h2>
              <input
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="ঠিকানার ধরন (বাড়ি / অফিস)"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                required
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                placeholder="প্রাপকের সম্পূর্ণ নাম"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <input
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="মোবাইল নাম্বার (017...)"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={addrDiv}
                  onChange={(e) => {
                    setAddrDiv(e.target.value);
                    const first = BD_DIVISIONS[e.target.value]?.[0] || '';
                    setAddrDist(first);
                  }}
                  className="px-2.5 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
                >
                  {Object.keys(BD_DIVISIONS).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={addrDist}
                  onChange={(e) => setAddrDist(e.target.value)}
                  className="px-2.5 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
                >
                  {(BD_DIVISIONS[addrDiv] || []).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              {addrDist === 'Dhaka' ? (
                <select
                  value={addrUpazila}
                  onChange={(e) => setAddrUpazila(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
                >
                  {DHAKA_UPAZILAS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={addrUpazila}
                  onChange={(e) => setAddrUpazila(e.target.value)}
                  placeholder="উপজেলা / থানা"
                  className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
                />
              )}
              <textarea
                required
                rows={2}
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                placeholder="বাসা নং, রোড, গ্রাম/মহল্লা"
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#097308] text-white text-xs font-semibold"
              >
                ঠিকানা সংরক্ষণ করুন
              </button>
            </form>
          </div>
        )}

        {tab === 'wishlist' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {wishedProducts.length === 0 ? (
              <div className="col-span-full bg-white border border-[#E6E9DF] rounded-2xl p-10 text-center text-sm text-[#697568]">
                আপনার পছন্দের তালিকা খালি।
              </div>
            ) : (
              wishedProducts.map((p) => (
                <div key={p.id} className="bg-white border border-[#E6E9DF] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={p.images[0]} alt={p.nameBn || p.name} className="w-16 h-16 rounded-lg object-cover bg-[#F5F0E4]" />
                    <div className="min-w-0">
                      <Link to={`/product/${p.slug}`} className="text-sm font-semibold text-[#202820] truncate block">
                        {p.nameBn || p.name}
                      </Link>
                      <p className="text-xs font-bold text-[#097308] tabular-nums">
                        {formatBDT(p.salePrice ?? p.regularPrice)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        addToCart({
                          productId: p.id,
                          sku: p.sku,
                          name: p.name,
                          nameBn: p.nameBn,
                          image: p.images[0] || '',
                          price: p.salePrice ?? p.regularPrice,
                          regularPrice: p.regularPrice,
                          quantity: 1,
                          weightGrams: p.weightGrams || 500,
                          categoryId: p.categoryId,
                        })
                      }
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#097308] text-white"
                    >
                      ব্যাগে যোগ করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.id)}
                      className="px-3 py-1 text-xs text-[#697568] hover:text-red-600"
                    >
                      বাদ দিন
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'returns' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              {returns.length === 0 ? (
                <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 text-sm text-[#697568]">
                  কোনো রিটার্ন বা রিফান্ড অনুরোধ নেই।
                </div>
              ) : (
                returns.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E6E9DF] rounded-xl p-4 flex justify-between gap-4">
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-[#202820]">
                        {r.orderNumber} · {r.requestType === 'return' ? 'পণ্য পরিবর্তন' : 'টাকা ফেরত'}
                      </p>
                      <p className="text-[#697568]">{r.reason}</p>
                      {r.adminNote && <p className="text-[#097308]">নোট: {r.adminNote}</p>}
                    </div>
                    <span className="text-xs font-semibold text-[#202820] capitalize">{r.status}</span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleReturnSubmit} className="lg:col-span-5 bg-white border border-[#E6E9DF] rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-sm text-[#202820]">রিটার্ন বা রিফান্ড অনুরোধ পাঠান</h2>
              <select
                required
                value={returnOrderId}
                onChange={(e) => setReturnOrderId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="">অর্ডার বেছে নিন</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {formatBDT(o.total)}
                  </option>
                ))}
              </select>
              <select
                value={returnType}
                onChange={(e) => setReturnType(e.target.value as 'return' | 'refund')}
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="return">পণ্য পরিবর্তন (রিটার্ন)</option>
                <option value="refund">টাকা ফেরত (রিফান্ড)</option>
              </select>
              <textarea
                required
                rows={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="সমস্যার কারণ বিস্তারিত লিখুন..."
                className="w-full px-3 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#097308] text-white text-xs font-semibold"
              >
                অনুরোধ পাঠান
              </button>
            </form>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-3 max-w-2xl">
            {notifications.length === 0 ? (
              <div className="bg-white border border-[#E6E9DF] rounded-2xl p-8 text-sm text-[#697568]">
                এখনো কোনো নোটিফিকেশন নেই।
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`border rounded-xl p-4 flex items-start justify-between gap-4 ${
                    n.read ? 'bg-white border-[#E6E9DF]' : 'bg-[#EEF5E9] border-[#097308]/30'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[#202820]">{n.title}</p>
                    <p className="text-xs text-[#697568] mt-0.5">{n.message}</p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() =>
                        void updateDoc(doc(db, 'notifications', n.id), { read: true })
                      }
                      className="text-xs font-semibold text-[#097308] whitespace-nowrap shrink-0"
                    >
                      পঠিত
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await updateOwnProfile(user.uid, { displayName: profileName, phone: profilePhone });
                pushToast('success', 'প্রোফাইল আপডেট হয়েছে।');
              }}
              className="bg-white border border-[#E6E9DF] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-bold text-base text-[#202820]">প্রোফাইল তথ্য</h2>
              <div>
                <label className="block text-xs font-semibold mb-1">সম্পূর্ণ নাম</label>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#E6E9DF] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">মোবাইল নাম্বার</label>
                <input
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2 text-sm border border-[#E6E9DF] rounded-xl"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#097308] text-white text-xs font-semibold">
                তথ্য সেভ করুন
              </button>
            </form>

            <div className="bg-white border border-[#E6E9DF] rounded-2xl p-6 space-y-4">
              <h2 className="font-bold text-base text-[#202820]">পাসওয়ার্ড ও নিরাপত্তা</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newPassword.length < 6) return;
                  try {
                    await updatePassword(user, newPassword);
                    setNewPassword('');
                    pushToast('success', 'পাসওয়ার্ড পরিবর্তন হয়েছে।');
                  } catch (err) {
                    pushToast('error', err instanceof Error ? err.message : 'আবার লগইন করে চেষ্টা করুন।');
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                  className="w-full px-3 py-2 text-sm border border-[#E6E9DF] rounded-xl"
                />
                <button type="submit" className="px-4 py-2 rounded-xl border border-[#E6E9DF] text-xs font-semibold">
                  পাসওয়ার্ড পরিবর্তন করুন
                </button>
              </form>

              <div className="pt-4 border-t border-[#E6E9DF]">
                <button
                  type="button"
                  onClick={async () => {
                    await updateOwnProfile(user.uid, { deletionRequested: true });
                    pushToast('info', 'অ্যাকাউন্ট ডিলিট করার অনুরোধ জমা হয়েছে।');
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  অ্যাকাউন্ট মুছে ফেলার অনুরোধ করুন
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
