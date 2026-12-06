import React, { useState } from 'react';
import { Check, Printer, Truck, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { adminUpdateOrderAndInventory, makeSafeId } from '../../services/firestoreService';
import type { Order, OrderStatus, ProductReview, ReturnRequest } from '../../types/ecommerce';
import { formatBDT, formatDhakaDateTime, formatLocalBdPhone } from '../../utils/bangladesh';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

interface Props {
  orders: Order[];
  returns: ReturnRequest[];
  reviews: ProductReview[];
  actor: { uid: string; email: string };
  onReload: () => Promise<void>;
  pushToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}

export const AdminOrders: React.FC<Props> = ({
  orders,
  returns,
  reviews,
  actor,
  onReload,
  pushToast,
}) => {
  const [subTab, setSubTab] = useState<'orders' | 'returns' | 'reviews'>('orders');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Order action modal fields
  const [newStatus, setNewStatus] = useState<OrderStatus>('Confirmed');
  const [courierProvider, setCourierProvider] = useState('Steadfast');
  const [trackingId, setTrackingId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<Order['paymentStatus']>('pending');
  const [codCollected, setCodCollected] = useState(false);
  const [internalNotes, setInternalNotes] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const openOrder = (ord: Order) => {
    setSelectedOrder(ord);
    setNewStatus(ord.status);
    setCourierProvider(ord.courierProvider || 'Steadfast');
    setTrackingId(ord.trackingId || '');
    setPaymentStatus(ord.paymentStatus);
    setCodCollected(Boolean(ord.codCollected));
    setInternalNotes(ord.internalNotes || '');
    setCustomerNotes(ord.customerNotes || '');
  };

  const handleDispatchViaApi = async () => {
    if (!selectedOrder) return;
    setBusy(true);
    try {
      const res = await fetch('/api/couriers/create-shipment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: courierProvider.toLowerCase(),
          orderNumber: selectedOrder.orderNumber,
          recipientName: selectedOrder.customerName,
          recipientPhone: selectedOrder.phone,
          recipientAddress: `${selectedOrder.fullAddress}, ${selectedOrder.upazila}, ${selectedOrder.district}`,
          codAmount: selectedOrder.paymentMethod === 'cod' ? selectedOrder.total : 0,
          weightGrams: selectedOrder.items.reduce((a, i) => a + i.weightGrams * i.quantity, 0),
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        trackingId?: string;
        error?: string;
        fallbackMode?: string;
      };
      if (data.ok && data.trackingId) {
        setTrackingId(data.trackingId);
        await setDoc(doc(db, 'shipments', makeSafeId('shp')), {
          orderId: selectedOrder.id,
          orderNumber: selectedOrder.orderNumber,
          courierProvider,
          trackingId: data.trackingId,
          status: 'Dispatched via API',
          mode: 'api',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('success', `Courier API assigned Tracking ID: ${data.trackingId}`);
      } else {
        pushToast('info', data.error || 'Courier API not configured — enter Tracking ID manually below.');
      }
    } catch {
      pushToast('error', 'Failed to reach courier dispatch endpoint.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setBusy(true);
    try {
      await adminUpdateOrderAndInventory({
        orderId: selectedOrder.id,
        newStatus,
        courierProvider,
        trackingId,
        paymentStatus,
        codCollected,
        internalNotes,
        customerNotes,
        actor,
      });
      if (trackingId.trim()) {
        await setDoc(doc(db, 'shipments', makeSafeId('shp')), {
          orderId: selectedOrder.id,
          orderNumber: selectedOrder.orderNumber,
          courierProvider,
          trackingId: trackingId.trim(),
          status: newStatus,
          mode: 'manual',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setSelectedOrder(null);
      await onReload();
      pushToast('success', 'Order updated and stock synchronized.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setBusy(false);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders', label: `Orders (${orders.length})` },
          { id: 'returns', label: `Returns & Refunds (${returns.length})` },
          { id: 'reviews', label: `Review Moderation (${reviews.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
              subTab === t.id
                ? 'bg-[#097308] text-white border-[#097308]'
                : 'bg-white text-[#202820] border-[#E6E9DF]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'orders' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order #, customer, phone..."
              className="px-3.5 py-2 text-xs bg-white border border-[#E6E9DF] rounded-xl w-64"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-[#E6E9DF] rounded-xl"
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                  <th className="p-3">Order #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Courier</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E9DF]/60">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#FFFDF5]">
                    <td className="p-3 font-mono-num font-bold">{o.orderNumber}</td>
                    <td className="p-3">
                      <p className="font-semibold text-[#202820]">{o.customerName}</p>
                      <p className="text-[#697568]">{formatLocalBdPhone(o.phone)}</p>
                    </td>
                    <td className="p-3">
                      {o.upazila}, {o.district}
                    </td>
                    <td className="p-3 uppercase">
                      {o.paymentMethod} ({o.paymentStatus})
                    </td>
                    <td className="p-3 font-semibold text-[#097308]">{o.status}</td>
                    <td className="p-3 text-[#697568]">
                      {o.courierProvider ? `${o.courierProvider} ${o.trackingId || ''}` : '—'}
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums">{formatBDT(o.total)}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => openOrder(o)}
                        className="px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === 'returns' && (
        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF]">
                <th className="p-3">Order #</th>
                <th className="p-3">Type</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {returns.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-mono-num font-semibold">{r.orderNumber}</td>
                  <td className="p-3 uppercase">{r.requestType}</td>
                  <td className="p-3 max-w-xs">{r.reason}</td>
                  <td className="p-3 capitalize font-semibold">{r.status}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'returns', r.id), {
                          status: 'approved',
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="px-2.5 py-1 bg-[#EEF5E9] text-[#064F08] rounded font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'returns', r.id), {
                          status: 'refunded',
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="px-2.5 py-1 bg-[#097308] text-white rounded font-semibold"
                    >
                      Mark Refunded
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'returns', r.id), {
                          status: 'rejected',
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="px-2.5 py-1 bg-red-50 text-red-700 rounded font-semibold"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'reviews' && (
        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF]">
                <th className="p-3">Author</th>
                <th className="p-3">Rating</th>
                <th className="p-3">Comment</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {reviews.map((rev) => (
                <tr key={rev.id}>
                  <td className="p-3 font-semibold">
                    {rev.authorName}
                    {rev.reported && <span className="block text-red-600">Reported</span>}
                  </td>
                  <td className="p-3 tabular-nums">{rev.rating} / 5</td>
                  <td className="p-3 max-w-md">{rev.comment}</td>
                  <td className="p-3 capitalize">{rev.status}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'productReviews', rev.id), {
                          status: 'approved',
                          reported: false,
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="p-1.5 text-[#097308] bg-[#EEF5E9] rounded"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'productReviews', rev.id), {
                          status: 'rejected',
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="p-1.5 text-red-600 bg-red-50 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveOrderUpdate}
            className="bg-white rounded-2xl border border-[#E6E9DF] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E9DF]">
              <div>
                <h3 className="font-display text-xl font-bold text-[#202820]">
                  Order {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#697568]">
                  Placed {formatDhakaDateTime(selectedOrder.createdAt)} · {selectedOrder.customerName} ({formatLocalBdPhone(selectedOrder.phone)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#E6E9DF] rounded-lg no-print"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>

            <div className="p-3 bg-[#FFFDF5] border border-[#E6E9DF] rounded-xl text-xs space-y-1">
              <p>
                <strong>Delivery Address:</strong> {selectedOrder.fullAddress}, {selectedOrder.upazila},{' '}
                {selectedOrder.district}
              </p>
              <p>
                <strong>Items:</strong>{' '}
                {selectedOrder.items
                  .map((i) => `${i.name} (${i.variationLabel || 'Std'}) × ${i.quantity} = ${formatBDT(i.price * i.quantity)}`)
                  .join(' | ')}
              </p>
              <p>
                <strong>Total:</strong> {formatBDT(selectedOrder.total)} (Delivery: {formatBDT(selectedOrder.deliveryCharge)}, Discount: {formatBDT(selectedOrder.discount)})
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Order Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as Order['paymentStatus'])}
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>

            <div className="p-4 border border-[#E6E9DF] rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#097308]" />
                  <span>Bangladesh Courier Assignment</span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDispatchViaApi}
                  className="px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold"
                >
                  Dispatch via Courier API
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={courierProvider}
                  onChange={(e) => setCourierProvider(e.target.value)}
                  className="px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
                >
                  <option value="Steadfast">Steadfast Courier</option>
                  <option value="Pathao">Pathao Courier</option>
                  <option value="RedX">RedX</option>
                  <option value="Own Rider">Own Rider (Savar / Dhaka)</option>
                </select>
                <input
                  value={trackingId}
                  onChange={(e) => setTrackingId(e.target.value)}
                  placeholder="Courier Tracking / Consignment ID"
                  className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Internal staff notes"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Customer-visible update note"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={codCollected}
                onChange={(e) => setCodCollected(e.target.checked)}
              />
              <span>Cash on Delivery (COD) cash collected & reconciled</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E6E9DF]">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 text-xs border border-[#E6E9DF] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 text-xs font-semibold bg-[#097308] text-white rounded-lg"
              >
                {busy ? 'Saving...' : 'Save Order & Sync Stock'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
