import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  Database,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Package,
  Palette,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useStore } from '../../context/StoreContext';
import { fetchAdminDashboardData, seedInitialDatabase } from '../../services/firestoreService';
import type {
  AdminPermission,
  AdminUser,
  AppNotification,
  AuditLog,
  Category,
  CmsPage,
  Coupon,
  Expense,
  HomepageSection,
  InventoryMovement,
  Order,
  Product,
  ProductReview,
  Purchase,
  ReturnRequest,
  ShippingZone,
  Supplier,
  Testimonial,
  UserProfile,
} from '../../types/ecommerce';
import { AdminOverview } from './AdminOverview';
import { AdminCatalog } from './AdminCatalog';
import { AdminOrders } from './AdminOrders';
import { AdminOperations } from './AdminOperations';
import { AdminCmsAndSettings } from './AdminCmsAndSettings';

interface NavEntry {
  id: string;
  label: string;
  permission: AdminPermission;
  icon: React.FC<{ className?: string }>;
}

const ADMIN_NAV: NavEntry[] = [
  { id: 'overview', label: 'Overview', permission: 'overview.view', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders & Returns', permission: 'orders.manage', icon: ShoppingBag },
  { id: 'products', label: 'Products', permission: 'products.manage', icon: Package },
  { id: 'categories', label: 'Categories', permission: 'categories.manage', icon: FolderTree },
  { id: 'inventory', label: 'Inventory', permission: 'inventory.manage', icon: Boxes },
  { id: 'customers', label: 'Customers', permission: 'customers.manage', icon: Users },
  { id: 'coupons', label: 'Coupons', permission: 'coupons.manage', icon: Tag },
  { id: 'finance', label: 'Suppliers & Finance', permission: 'expenses.manage', icon: Wallet },
  { id: 'reports', label: 'Reports & Export', permission: 'reports.view', icon: BarChart3 },
  { id: 'cms', label: 'Website CMS', permission: 'cms.manage', icon: LayoutTemplate },
  { id: 'theme', label: 'Theme & Brand', permission: 'theme.manage', icon: Palette },
  { id: 'settings', label: 'Store Settings', permission: 'settings.manage', icon: Settings },
  { id: 'roles', label: 'Roles & Audit', permission: 'roles.manage', icon: ShieldCheck },
];

export const AdminDashboard: React.FC = () => {
  const { section } = useParams<{ section?: string }>();
  const navigate = useNavigate();
  const {
    user,
    authReady,
    isAdmin,
    hasPermission,
    signInWithGoogle,
    signInWithEmail,
    resendVerification,
    logout,
    seeded,
    navigationMenus,
    businessSettings,
    themeSettings,
    paymentSettings,
    announcement,
    refreshStorefront,
    pushToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<string>(section || 'overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Login inputs if not signed in
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin dataset
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>([]);
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);

  useEffect(() => {
    if (section && ADMIN_NAV.some((n) => n.id === section)) {
      setActiveTab(section);
    }
  }, [section]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const data = await fetchAdminDashboardData();
      setOrders(data.orders);
      setCustomers(data.customers);
      setProducts(data.products);
      setCategories(data.categories);
      setCoupons(data.coupons);
      setMovements(data.movements);
      setSuppliers(data.suppliers);
      setPurchases(data.purchases);
      setExpenses(data.expenses);
      setReturns(data.returns);
      setReviews(data.reviews);
      setNotifications(data.notifications);
      setAdminUsers(data.adminUsers);
      setAuditLogs(data.auditLogs);
      setShippingZones(data.shippingZones);
      setHomepageSections(data.homepageSections);
      setPages(data.pages);
      setTestimonials(data.testimonials);
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
      void refreshStorefront(true);
    }
  }, [isAdmin, loadAdminData, refreshStorefront]);

  const switchTab = (tabId: string) => {
    setActiveTab(tabId);
    setSidebarOpen(false);
    navigate(tabId === 'overview' ? '/admin' : `/admin/${tabId}`, { replace: true });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center text-sm text-[#697568]">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#E6E9DF] rounded-2xl p-8 space-y-5">
          <div className="text-center">
            <img
              src={themeSettings.logoLightUrl}
              alt="ZARAF FOOD"
              className="h-10 w-auto mx-auto mb-3 object-contain"
            />
            <h1 className="font-display text-2xl font-bold text-[#202820]">Admin Operations Sign In</h1>
            <p className="text-xs text-[#697568] mt-1">
              Sign in with an authorized administrator account to manage ZARAF FOOD.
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
                setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
              });
            }}
            className="w-full py-3 rounded-xl bg-[#097308] text-white text-sm font-semibold hover:bg-[#064F08]"
          >
            Continue with Google
          </button>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthError(null);
              try {
                await signInWithEmail(loginEmail, loginPass);
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Sign-in failed.';
                setAuthError(msg);
                pushToast('error', msg);
              }
            }}
            className="space-y-3 pt-3 border-t border-[#E6E9DF] text-xs"
          >
            <input
              required
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Admin Email"
              className="w-full px-3.5 py-2.5 border border-[#E6E9DF] rounded-xl"
            />
            <input
              required
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 border border-[#E6E9DF] rounded-xl"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl border border-[#E6E9DF] font-semibold hover:bg-[#EEF5E9]"
            >
              Sign In with Email
            </button>
          </form>
          <p className="text-[11px] text-[#697568] text-center">
            Authorized Admin Emails: arafatsunnythree@gmail.com, aliasraf0162@gmail.com
          </p>
          <div className="text-center">
            <Link to="/" className="text-xs text-[#097308] underline">
              ← Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#E6E9DF] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#202820]">Email Verification Required</h1>
          <p className="text-xs text-[#697568]">
            Please verify <strong>{user.email}</strong> via the link sent to your inbox, then reload this page.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
            >
              Resend Verification
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl border border-[#E6E9DF] text-xs"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#E6E9DF] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#202820]">Access Restricted</h1>
          <p className="text-xs text-[#697568]">
            The account <strong>{user.email}</strong> does not have staff or administrator permissions.
          </p>
          <div className="flex justify-center gap-3">
            <Link to="/" className="px-4 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold">
              Go to Storefront
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl border border-[#E6E9DF] text-xs"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allowedNav = ADMIN_NAV.filter((item) => hasPermission(item.permission));
  const actor = { uid: user.uid, email: user.email || 'admin' };
  const unreadNotifs = notifications.filter((n) => !n.read);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialDatabase(actor.uid, actor.email);
      await refreshStorefront(true);
      await loadAdminData();
      pushToast('success', 'ZARAF FOOD starter catalog, shipping zones, and CMS initialized!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Database seed failed.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF5] text-[#202820] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#064F08] text-white flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/15">
            <Link to="/admin" className="flex items-center gap-2">
              <div className="bg-white rounded-lg px-2 py-1">
                <img src={themeSettings.logoLightUrl} alt="ZARAF FOOD" className="h-6 w-auto" />
              </div>
              <span className="text-xs font-semibold tracking-wide text-white/90">ADMIN</span>
            </Link>
            <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-140px)]">
            {allowedNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                    active ? 'bg-white text-[#064F08] font-semibold' : 'text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/15 text-xs space-y-2">
          <p className="truncate text-white/75">{user.email}</p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E6E9DF] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E6E9DF]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#202820] truncate">
              {ADMIN_NAV.find((n) => n.id === activeTab)?.label || 'Overview'}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!seeded && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAAF08] text-[#202820] text-xs font-bold hover:bg-[#F8D76B]"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seeding ? 'Seeding...' : 'Seed Starter DB'}</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-xl border border-[#E6E9DF] hover:bg-[#EEF5E9]"
                aria-label="Admin notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-[#E6E9DF] rounded-2xl shadow-xl p-4 z-50 text-xs space-y-2">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E6E9DF]">
                    <span className="font-semibold">Admin Notifications</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-[#697568]">
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[#697568] py-3">No notifications yet.</p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          className={`p-2.5 rounded-xl border ${
                            n.read ? 'border-[#E6E9DF] bg-white' : 'border-[#097308]/40 bg-[#EEF5E9]/50'
                          }`}
                        >
                          <p className="font-semibold text-[#202820]">{n.title}</p>
                          <p className="text-[#697568] mt-0.5">{n.message}</p>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={async () => {
                                await updateDoc(doc(db, 'notifications', n.id), {
                                  read: true,
                                  updatedAt: serverTimestamp(),
                                }).catch(() => {});
                                await loadAdminData();
                              }}
                              className="mt-1 text-[11px] font-semibold text-[#097308] underline"
                            >
                              Mark as read
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E6E9DF] text-xs font-semibold hover:bg-[#EEF5E9]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Storefront</span>
            </Link>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1 max-w-7xl w-full mx-auto">
          {loadingData && products.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#697568]">Loading operations workspace...</div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <AdminOverview
                  orders={orders}
                  products={products}
                  customers={customers}
                  returns={returns}
                  onNavigateTab={switchTab}
                />
              )}

              {(activeTab === 'products' || activeTab === 'categories' || activeTab === 'inventory') && (
                <AdminCatalog
                  mode={activeTab}
                  products={products}
                  categories={categories}
                  movements={movements}
                  actor={actor}
                  onReload={async () => {
                    await loadAdminData();
                    await refreshStorefront(true);
                  }}
                  pushToast={pushToast}
                />
              )}

              {activeTab === 'orders' && (
                <AdminOrders
                  orders={orders}
                  returns={returns}
                  reviews={reviews}
                  actor={actor}
                  onReload={loadAdminData}
                  pushToast={pushToast}
                />
              )}

              {(activeTab === 'customers' ||
                activeTab === 'coupons' ||
                activeTab === 'finance' ||
                activeTab === 'reports') && (
                <AdminOperations
                  mode={activeTab}
                  customers={customers}
                  orders={orders}
                  products={products}
                  coupons={coupons}
                  suppliers={suppliers}
                  purchases={purchases}
                  expenses={expenses}
                  onReload={loadAdminData}
                  pushToast={pushToast}
                />
              )}

              {(activeTab === 'cms' ||
                activeTab === 'theme' ||
                activeTab === 'settings' ||
                activeTab === 'roles') && (
                <AdminCmsAndSettings
                  mode={activeTab}
                  homepageSections={homepageSections}
                  navigationMenus={navigationMenus}
                  pages={pages}
                  testimonials={testimonials}
                  shippingZones={shippingZones}
                  adminUsers={adminUsers}
                  auditLogs={auditLogs}
                  businessSettings={businessSettings}
                  themeSettings={themeSettings}
                  paymentSettings={paymentSettings}
                  announcement={announcement}
                  actor={actor}
                  onReload={async () => {
                    await loadAdminData();
                    await refreshStorefront(true);
                  }}
                  pushToast={pushToast}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
