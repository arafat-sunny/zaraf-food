import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { AlertTriangle, DollarSign, Package, ShoppingBag, Users } from 'lucide-react';
import type { Order, Product, ReturnRequest, UserProfile } from '../../types/ecommerce';
import { formatBDT, formatDhakaDateTime } from '../../utils/bangladesh';

interface Props {
  orders: Order[];
  products: Product[];
  customers: UserProfile[];
  returns: ReturnRequest[];
  onNavigateTab: (tab: string) => void;
}

export const AdminOverview: React.FC<Props> = ({
  orders,
  products,
  customers,
  returns,
  onNavigateTab,
}) => {
  const stats = useMemo(() => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const monthKey = now.toISOString().slice(0, 7);

    let totalRevenue = 0;
    let todaySales = 0;
    let monthlySales = 0;
    let totalDiscounts = 0;
    let pending = 0;
    let processing = 0;
    let completed = 0;
    let cancelled = 0;

    const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();

    for (const ord of orders) {
      const isCancelled = ord.status === 'Cancelled' || ord.status === 'Returned' || ord.status === 'Refunded';
      if (!isCancelled) {
        totalRevenue += ord.total || 0;
        totalDiscounts += ord.discount || 0;
      }
      if (ord.status === 'Pending') pending += 1;
      if (['Confirmed', 'Processing', 'Ready to Ship', 'Shipped', 'Out for Delivery'].includes(ord.status)) {
        processing += 1;
      }
      if (ord.status === 'Delivered') completed += 1;
      if (isCancelled) cancelled += 1;

      const ts = ord.statusHistory?.[0]?.timestamp || '';
      const day = ts.slice(0, 10);
      if (day === todayKey && !isCancelled) todaySales += ord.total || 0;
      if (day.startsWith(monthKey) && !isCancelled) monthlySales += ord.total || 0;
      if (day) {
        const cur = dailyMap.get(day) || { date: day.slice(5), revenue: 0, orders: 0 };
        cur.orders += 1;
        if (!isCancelled) cur.revenue += ord.total || 0;
        dailyMap.set(day, cur);
      }
    }

    const lowStock = products.filter(
      (p) => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 10)
    );
    const outOfStock = products.filter((p) => p.stock <= 0);
    const pendingRefunds = returns.filter((r) => r.status === 'pending').length;

    const productSalesMap = new Map<string, { name: string; qty: number; rev: number }>();
    for (const ord of orders) {
      if (ord.status === 'Cancelled') continue;
      for (const item of ord.items) {
        const cur = productSalesMap.get(item.productId) || { name: item.name, qty: 0, rev: 0 };
        cur.qty += item.quantity;
        cur.rev += item.price * item.quantity;
        productSalesMap.set(item.productId, cur);
      }
    }

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const chartData = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([, v]) => v);

    return {
      totalRevenue,
      todaySales,
      monthlySales,
      totalDiscounts,
      pending,
      processing,
      completed,
      cancelled,
      lowStock,
      outOfStock,
      pendingRefunds,
      topProducts,
      chartData,
    };
  }, [orders, products, returns]);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#697568]">
            <span>Total Order Revenue</span>
            <DollarSign className="w-4 h-4 text-[#097308]" />
          </div>
          <p className="text-2xl font-bold text-[#202820] mt-2 tabular-nums">
            {formatBDT(stats.totalRevenue)}
          </p>
          <p className="text-xs text-[#697568] mt-1 tabular-nums">
            Today: {formatBDT(stats.todaySales)} · Month: {formatBDT(stats.monthlySales)}
          </p>
        </div>

        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#697568]">
            <span>Orders ({orders.length})</span>
            <ShoppingBag className="w-4 h-4 text-[#097308]" />
          </div>
          <p className="text-2xl font-bold text-[#202820] mt-2 tabular-nums">
            {stats.pending} Pending
          </p>
          <p className="text-xs text-[#697568] mt-1 tabular-nums">
            Active: {stats.processing} · Delivered: {stats.completed} · Cancelled: {stats.cancelled}
          </p>
        </div>

        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#697568]">
            <span>Catalog & Inventory</span>
            <Package className="w-4 h-4 text-[#097308]" />
          </div>
          <p className="text-2xl font-bold text-[#202820] mt-2 tabular-nums">
            {products.length} Products
          </p>
          <p className="text-xs text-[#697568] mt-1 tabular-nums">
            Low Stock: {stats.lowStock.length} · Out: {stats.outOfStock.length}
          </p>
        </div>

        <div className="bg-white border border-[#E6E9DF] rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-[#697568]">
            <span>Customers & Refunds</span>
            <Users className="w-4 h-4 text-[#097308]" />
          </div>
          <p className="text-2xl font-bold text-[#202820] mt-2 tabular-nums">
            {customers.length} Registered
          </p>
          <p className="text-xs text-[#697568] mt-1 tabular-nums">
            Discounts: {formatBDT(stats.totalDiscounts)} · Pending Returns: {stats.pendingRefunds}
          </p>
        </div>
      </div>

      {/* Real Database Revenue Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E6E9DF] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202820] mb-4">
            Daily Sales Revenue (Real Order Records)
          </h2>
          {stats.chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#697568]">
              No order records yet. Chart will populate automatically as orders arrive.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E9DF" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#097308" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#202820]">Low & Out-of-Stock Alerts</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs font-semibold text-[#097308] hover:underline"
            >
              Manage →
            </button>
          </div>
          {stats.lowStock.length === 0 && stats.outOfStock.length === 0 ? (
            <p className="text-xs text-[#697568]">All active products are adequately stocked.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {[...stats.outOfStock, ...stats.lowStock].slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs p-2 rounded-lg bg-[#FFFDF5] border border-[#E6E9DF]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        p.stock <= 0 ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                    <span className="truncate font-medium text-[#202820]">{p.name}</span>
                  </div>
                  <span className="font-mono-num font-bold shrink-0">
                    {p.stock <= 0 ? 'OUT' : `${p.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E6E9DF] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#202820]">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#097308] hover:underline"
            >
              View All Orders →
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="text-xs text-[#697568]">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[#697568] border-b border-[#E6E9DF]">
                    <th className="py-2">Order #</th>
                    <th className="py-2">Customer</th>
                    <th className="py-2">Status</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E9DF]/60">
                  {orders.slice(0, 6).map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 font-mono-num font-semibold">{o.orderNumber}</td>
                      <td className="py-2.5">
                        {o.customerName}
                        <span className="block text-[11px] text-[#697568]">
                          {o.district} · {formatDhakaDateTime(o.createdAt)}
                        </span>
                      </td>
                      <td className="py-2.5 font-medium text-[#097308]">{o.status}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">
                        {formatBDT(o.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E9DF] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#202820] mb-4">Top-Selling Products</h2>
          {stats.topProducts.length === 0 ? (
            <p className="text-xs text-[#697568]">Sales rankings appear once orders are recorded.</p>
          ) : (
            <div className="space-y-3">
              {stats.topProducts.map((tp, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#202820] truncate">
                    {idx + 1}. {tp.name}
                  </span>
                  <span className="font-mono-num text-[#697568] shrink-0">
                    {tp.qty} units · {formatBDT(tp.rev)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
