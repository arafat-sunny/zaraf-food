import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { makeSafeId } from '../../services/firestoreService';
import type {
  Coupon,
  Expense,
  Order,
  Product,
  Purchase,
  Supplier,
  UserProfile,
} from '../../types/ecommerce';
import { formatBDT } from '../../utils/bangladesh';

interface Props {
  mode: 'customers' | 'coupons' | 'finance' | 'reports';
  customers: UserProfile[];
  orders: Order[];
  products: Product[];
  coupons: Coupon[];
  suppliers: Supplier[];
  purchases: Purchase[];
  expenses: Expense[];
  onReload: () => Promise<void>;
  pushToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}

export const AdminOperations: React.FC<Props> = ({
  mode,
  customers,
  orders,
  products,
  coupons,
  suppliers,
  purchases,
  expenses,
  onReload,
  pushToast,
}) => {
  // Coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<Coupon['type']>('percentage');
  const [couponValue, setCouponValue] = useState(10);
  const [couponMin, setCouponMin] = useState(500);
  const [couponExpiry, setCouponExpiry] = useState('');

  // Supplier & Purchase & Expense forms
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supBal, setSupBal] = useState(0);

  const [purSupplierId, setPurSupplierId] = useState('');
  const [purProdId, setPurProdId] = useState('');
  const [purQty, setPurQty] = useState(10);
  const [purCost, setPurCost] = useState(300);

  const [expCat, setExpCat] = useState<Expense['category']>('Packaging');
  const [expAmount, setExpAmount] = useState(0);
  const [expMethod, setExpMethod] = useState('Cash');
  const [expDesc, setExpDesc] = useState('');

  // Reports date filter
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const financeSummary = useMemo(() => {
    const validOrders = orders.filter((o) => !['Cancelled', 'Returned', 'Refunded'].includes(o.status));
    const totalSales = validOrders.reduce((acc, o) => acc + o.total, 0);
    let estimatedCogs = 0;
    for (const o of validOrders) {
      for (const i of o.items) {
        const prod = products.find((p) => p.id === i.productId);
        estimatedCogs += (prod?.costPrice || 0) * i.quantity;
      }
    }
    const totalPurchases = purchases.reduce((acc, p) => acc + p.totalCost, 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const outstandingSuppliers = suppliers.reduce((acc, s) => acc + s.outstandingBalance, 0);
    const estGrossProfit = totalSales - estimatedCogs;
    const estNetProfit = estGrossProfit - totalExpenses;
    return {
      totalSales,
      estimatedCogs,
      totalPurchases,
      totalExpenses,
      outstandingSuppliers,
      estGrossProfit,
      estNetProfit,
    };
  }, [expenses, orders, products, purchases, suppliers]);

  if (mode === 'customers') {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#202820]">Customers ({customers.length})</h2>
        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                <th className="p-3">Customer</th>
                <th className="p-3">Email</th>
                <th className="p-3 text-right">Orders</th>
                <th className="p-3 text-right">Lifetime Spend</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {customers.map((c) => {
                const custOrders = orders.filter((o) => o.userId === c.uid && o.status !== 'Cancelled');
                const spent = custOrders.reduce((s, o) => s + o.total, 0);
                return (
                  <tr key={c.uid}>
                    <td className="p-3 font-semibold">{c.displayName}</td>
                    <td className="p-3 text-[#697568]">{c.email}</td>
                    <td className="p-3 text-right font-mono-num">{custOrders.length}</td>
                    <td className="p-3 text-right font-mono-num font-semibold">{formatBDT(spent)}</td>
                    <td className="p-3">{c.blocked ? 'Blocked' : 'Active'}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'users', c.uid), {
                            blocked: !c.blocked,
                            updatedAt: serverTimestamp(),
                          });
                          await onReload();
                        }}
                        className="px-3 py-1 rounded-lg border border-[#E6E9DF] text-xs"
                      >
                        {c.blocked ? 'Unblock' : 'Block'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'coupons') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                <th className="p-3">Code</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Value</th>
                <th className="p-3 text-right">Min Order</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {coupons.map((cp) => (
                <tr key={cp.id}>
                  <td className="p-3 font-mono-num font-bold text-[#097308]">{cp.code}</td>
                  <td className="p-3 capitalize">{cp.type.replace('_', ' ')}</td>
                  <td className="p-3 text-right font-mono-num">
                    {cp.type === 'percentage' ? `${cp.value}%` : formatBDT(cp.value)}
                  </td>
                  <td className="p-3 text-right font-mono-num">{formatBDT(cp.minPurchase)}</td>
                  <td className="p-3">{cp.active ? 'Active' : 'Paused'}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateDoc(doc(db, 'coupons', cp.id), {
                          active: !cp.active,
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      }}
                      className="text-xs text-[#097308] underline"
                    >
                      Toggle
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'coupons', cp.id));
                        await onReload();
                      }}
                      className="text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const code = couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (!code) return;
            await setDoc(doc(db, 'coupons', code), {
              code,
              type: couponType,
              value: Number(couponValue),
              minPurchase: Number(couponMin),
              expiryDate: couponExpiry || '',
              active: true,
              usedCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setCouponCode('');
            await onReload();
            pushToast('success', `Coupon ${code} created.`);
          }}
          className="lg:col-span-4 bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3 text-xs"
        >
          <h3 className="font-semibold text-sm text-[#202820]">Create Coupon Campaign</h3>
          <input
            required
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="Code (e.g. ZARAF10)"
            className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg uppercase"
          />
          <select
            value={couponType}
            onChange={(e) => setCouponType(e.target.value as Coupon['type'])}
            className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
          >
            <option value="percentage">Percentage Discount (%)</option>
            <option value="fixed">Fixed Amount Discount (৳)</option>
            <option value="free_shipping">Free Shipping</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={couponValue}
              onChange={(e) => setCouponValue(Number(e.target.value))}
              placeholder="Discount Value"
              className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              type="number"
              value={couponMin}
              onChange={(e) => setCouponMin(Number(e.target.value))}
              placeholder="Min Order (৳)"
              className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
          </div>
          <input
            type="date"
            value={couponExpiry}
            onChange={(e) => setCouponExpiry(e.target.value)}
            className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#097308] text-white font-semibold"
          >
            Create Coupon
          </button>
        </form>
      </div>
    );
  }

  if (mode === 'finance') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-4">
            <p className="text-xs text-[#697568]">Gross Order Revenue</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatBDT(financeSummary.totalSales)}</p>
          </div>
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-4">
            <p className="text-xs text-[#697568]">Est. Product Cost (COGS)</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatBDT(financeSummary.estimatedCogs)}</p>
          </div>
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-4">
            <p className="text-xs text-[#697568]">Operating Expenses</p>
            <p className="text-xl font-bold tabular-nums mt-1">{formatBDT(financeSummary.totalExpenses)}</p>
          </div>
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-4">
            <p className="text-xs text-[#697568]">Estimated Net Profit</p>
            <p className="text-xl font-bold text-[#097308] tabular-nums mt-1">
              {formatBDT(financeSummary.estNetProfit)}
            </p>
          </div>
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-4">
            <p className="text-xs text-[#697568]">Supplier Balance Due</p>
            <p className="text-xl font-bold text-amber-700 tabular-nums mt-1">
              {formatBDT(financeSummary.outstandingSuppliers)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Suppliers */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await setDoc(doc(db, 'suppliers', makeSafeId('sup')), {
                name: supName,
                phone: supPhone,
                outstandingBalance: Number(supBal),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              setSupName('');
              setSupPhone('');
              setSupBal(0);
              await onReload();
              pushToast('success', 'Supplier added.');
            }}
            className="bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3 text-xs"
          >
            <h3 className="font-semibold text-sm">Add Supplier</h3>
            <input
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Supplier / Farm Name"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              required
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="Phone"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              type="number"
              value={supBal}
              onChange={(e) => setSupBal(Number(e.target.value))}
              placeholder="Outstanding Balance (৳)"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#097308] text-white font-semibold">
              <Plus className="w-3.5 h-3.5 inline mr-1" /> Save Supplier
            </button>
            <div className="pt-2 space-y-1.5 max-h-40 overflow-y-auto">
              {suppliers.map((s) => (
                <div key={s.id} className="flex justify-between border-t border-[#E6E9DF]/60 pt-1.5">
                  <span>{s.name}</span>
                  <span className="font-mono-num">{formatBDT(s.outstandingBalance)}</span>
                </div>
              ))}
            </div>
          </form>

          {/* Purchase Entry */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const sup = suppliers.find((s) => s.id === purSupplierId);
              const prod = products.find((p) => p.id === purProdId);
              if (!sup || !prod) return;
              await setDoc(doc(db, 'purchases', makeSafeId('pur')), {
                supplierId: sup.id,
                supplierName: sup.name,
                productId: prod.id,
                productName: prod.name,
                quantity: Number(purQty),
                unitCost: Number(purCost),
                totalCost: Number(purQty) * Number(purCost),
                paymentStatus: 'paid',
                purchaseDate: new Date().toISOString().slice(0, 10),
                createdAt: serverTimestamp(),
              });
              await onReload();
              pushToast('success', 'Purchase recorded.');
            }}
            className="bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3 text-xs"
          >
            <h3 className="font-semibold text-sm">Record Stock Purchase</h3>
            <select
              required
              value={purSupplierId}
              onChange={(e) => setPurSupplierId(e.target.value)}
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
            >
              <option value="">Select Supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              required
              value={purProdId}
              onChange={(e) => setPurProdId(e.target.value)}
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
            >
              <option value="">Select Product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={purQty}
                onChange={(e) => setPurQty(Number(e.target.value))}
                placeholder="Qty"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                type="number"
                value={purCost}
                onChange={(e) => setPurCost(Number(e.target.value))}
                placeholder="Unit Cost"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-[#097308] text-white font-semibold">
              Record Purchase ({formatBDT(purQty * purCost)})
            </button>
          </form>

          {/* Expense Entry */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await setDoc(doc(db, 'expenses', makeSafeId('exp')), {
                category: expCat,
                amount: Number(expAmount),
                date: new Date().toISOString().slice(0, 10),
                paymentMethod: expMethod,
                description: expDesc,
                createdAt: serverTimestamp(),
              });
              setExpAmount(0);
              setExpDesc('');
              await onReload();
              pushToast('success', 'Expense recorded.');
            }}
            className="bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3 text-xs"
          >
            <h3 className="font-semibold text-sm">Record Business Expense</h3>
            <select
              value={expCat}
              onChange={(e) => setExpCat(e.target.value as Expense['category'])}
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
            >
              {[
                'Product purchasing',
                'Packaging',
                'Delivery',
                'Marketing',
                'Staff',
                'Rent',
                'Utilities',
                'Other expenses',
              ].map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(Number(e.target.value))}
                placeholder="Amount (৳)"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value)}
                placeholder="Method (Cash/bKash)"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>
            <input
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Description"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-[#097308] text-white font-semibold">
              Add Expense
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Reports Mode
  const filteredReportOrders = orders.filter((o) => {
    const day = (o.statusHistory?.[0]?.timestamp || '').slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  });

  const exportReportCsv = () => {
    const header = 'orderNumber,customer,district,status,paymentMethod,paymentStatus,subtotal,discount,deliveryCharge,total\n';
    const body = filteredReportOrders
      .map(
        (o) =>
          `"${o.orderNumber}","${o.customerName}","${o.district}","${o.status}","${o.paymentMethod}","${o.paymentStatus}",${o.subtotal},${o.discount},${o.deliveryCharge},${o.total}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zaraf-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E6E9DF] rounded-lg"
          />
          <span>to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 bg-white border border-[#E6E9DF] rounded-lg"
          />
        </div>
        <button
          type="button"
          onClick={exportReportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Report CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <p className="text-[#697568]">Filtered Orders</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{filteredReportOrders.length}</p>
        </div>
        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <p className="text-[#697568]">Filtered Revenue</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">
            {formatBDT(filteredReportOrders.reduce((s, o) => s + (o.status !== 'Cancelled' ? o.total : 0), 0))}
          </p>
        </div>
        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <p className="text-[#697568]">Est. Net Profit (Overall)</p>
          <p className="text-2xl font-bold text-[#097308] mt-1 tabular-nums">
            {formatBDT(financeSummary.estNetProfit)}
          </p>
        </div>
      </div>
    </div>
  );
};
