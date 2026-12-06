import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';
import {
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_THEME_SETTINGS,
} from '../../data/defaultCatalog';
import {
  adminSaveStoreSetting,
  logAdminAction,
  makeSafeId,
} from '../../services/firestoreService';
import type {
  AdminPermission,
  AdminRoleName,
  AdminUser,
  AnnouncementSettings,
  AuditLog,
  CmsPage,
  HeroBannerItem,
  HomepageSection,
  NavigationMenu,
  PaymentPublicSettings,
  PublicBusinessSettings,
  ShippingZone,
  Testimonial,
  ThemeSettings,
} from '../../types/ecommerce';
import { formatBDT, formatDhakaDateTime } from '../../utils/bangladesh';

interface Props {
  mode: 'cms' | 'theme' | 'settings' | 'roles';
  homepageSections: HomepageSection[];
  navigationMenus: NavigationMenu[];
  pages: CmsPage[];
  testimonials: Testimonial[];
  shippingZones: ShippingZone[];
  adminUsers: AdminUser[];
  auditLogs: AuditLog[];
  businessSettings: PublicBusinessSettings;
  themeSettings: ThemeSettings;
  paymentSettings: PaymentPublicSettings;
  announcement: AnnouncementSettings;
  actor: { uid: string; email: string };
  onReload: () => Promise<void>;
  pushToast: (t: 'success' | 'error' | 'info', msg: string) => void;
}

interface IntegrationCapability {
  configured: boolean;
  sandbox?: boolean;
  mode?: string;
  requiredEnvVars?: string[];
}

interface IntegrationStatusPayload {
  payments: Record<string, IntegrationCapability>;
  couriers: Record<string, IntegrationCapability>;
  notifications: Record<string, IntegrationCapability>;
}

const ALL_PERMISSIONS: Array<{ key: AdminPermission; label: string }> = [
  { key: 'overview.view', label: 'Overview & KPIs' },
  { key: 'products.manage', label: 'Products CRUD' },
  { key: 'categories.manage', label: 'Categories CRUD' },
  { key: 'orders.manage', label: 'Orders, Returns & Reviews' },
  { key: 'customers.manage', label: 'Customer CRM' },
  { key: 'inventory.manage', label: 'Inventory & Stock' },
  { key: 'coupons.manage', label: 'Coupons & Promotions' },
  { key: 'cms.manage', label: 'Website CMS' },
  { key: 'theme.manage', label: 'Theme & Brand Editor' },
  { key: 'settings.manage', label: 'Business Settings' },
  { key: 'payments.manage', label: 'Payment Gateways' },
  { key: 'shipping.manage', label: 'Shipping Zones' },
  { key: 'reports.view', label: 'Sales Reports' },
  { key: 'suppliers.manage', label: 'Suppliers & Purchases' },
  { key: 'expenses.manage', label: 'Expenses & Accounting' },
  { key: 'reviews.manage', label: 'Review Moderation' },
  { key: 'roles.manage', label: 'Admin Roles & Audit' },
];

const ROLE_DEFAULT_PERMS: Record<AdminRoleName, AdminPermission[]> = {
  'Super Admin': ALL_PERMISSIONS.map((p) => p.key),
  Administrator: ALL_PERMISSIONS.map((p) => p.key),
  'Order Manager': ['overview.view', 'orders.manage', 'customers.manage', 'shipping.manage', 'reports.view'],
  'Product Manager': ['overview.view', 'products.manage', 'categories.manage', 'reviews.manage'],
  'Inventory Manager': ['overview.view', 'inventory.manage', 'suppliers.manage', 'products.manage'],
  'Customer Support': ['overview.view', 'orders.manage', 'customers.manage', 'reviews.manage'],
  'Content Editor': ['overview.view', 'cms.manage', 'theme.manage'],
};

export const AdminCmsAndSettings: React.FC<Props> = ({
  mode,
  homepageSections,
  navigationMenus,
  pages,
  testimonials,
  shippingZones,
  adminUsers,
  auditLogs,
  businessSettings,
  themeSettings,
  paymentSettings,
  announcement,
  actor,
  onReload,
  pushToast,
}) => {
  // CMS sub-tabs
  const [cmsTab, setCmsTab] = useState<'sections' | 'menus' | 'pages' | 'testimonials' | 'announcement'>('sections');
  const [editingSection, setEditingSection] = useState<Partial<HomepageSection> | null>(null);
  const [editingMenuLoc, setEditingMenuLoc] = useState<NavigationMenu['location']>('header');
  const [menuDraft, setMenuDraft] = useState<NavigationMenu['items']>([]);
  const [editingPage, setEditingPage] = useState<Partial<CmsPage> | null>(null);
  const [testiDraft, setTestiDraft] = useState({ name: '', location: '', quote: '', productName: '', active: true });
  const [annDraft, setAnnDraft] = useState<AnnouncementSettings>(announcement);
  const [uploadingBannerIdx, setUploadingBannerIdx] = useState<number | null>(null);

  // Theme editor state
  const [themeDraft, setThemeDraft] = useState<ThemeSettings>(themeSettings);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Business, Shipping & Payments state
  const [settingsTab, setSettingsTab] = useState<'business' | 'shipping' | 'payments'>('business');
  const [bizDraft, setBizDraft] = useState<PublicBusinessSettings>(businessSettings);
  const [payDraft, setPayDraft] = useState<PaymentPublicSettings>(paymentSettings);
  const [editingZone, setEditingZone] = useState<Partial<ShippingZone> | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatusPayload | null>(null);

  // Roles & Audit state
  const [rolesTab, setRolesTab] = useState<'users' | 'audit'>('users');
  const [newAdmin, setNewAdmin] = useState<{
    uid: string;
    email: string;
    displayName: string;
    role: AdminRoleName;
    permissions: AdminPermission[];
    active: boolean;
  }>({
    uid: '',
    email: '',
    displayName: '',
    role: 'Order Manager',
    permissions: ROLE_DEFAULT_PERMS['Order Manager'],
    active: true,
  });

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setAnnDraft(announcement);
  }, [announcement]);

  useEffect(() => {
    setThemeDraft(themeSettings);
  }, [themeSettings]);

  useEffect(() => {
    setBizDraft(businessSettings);
  }, [businessSettings]);

  useEffect(() => {
    setPayDraft(paymentSettings);
  }, [paymentSettings]);

  useEffect(() => {
    const found = navigationMenus.find((m) => m.location === editingMenuLoc);
    setMenuDraft(found?.items || []);
  }, [editingMenuLoc, navigationMenus]);

  useEffect(() => {
    if (mode === 'settings') {
      fetch('/api/integrations/status')
        .then((r) => r.json())
        .then((data: { ok?: boolean; capabilities?: IntegrationStatusPayload }) => {
          if (data.ok && data.capabilities) setIntegrations(data.capabilities);
        })
        .catch(() => {
          // Ignore network error if offline
        });
    }
  }, [mode]);

  // ---------------------------------------------------------------------------
  // 1. WEBSITE CMS MODE
  // ---------------------------------------------------------------------------
  if (mode === 'cms') {
    const orderedSections = [...homepageSections]
      .filter((s) => s.sectionKey !== 'latest_blog')
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const swapSections = async (idxA: number, idxB: number) => {
      if (idxB < 0 || idxB >= orderedSections.length) return;
      const secA = orderedSections[idxA];
      const secB = orderedSections[idxB];
      setBusy(true);
      try {
        const batch = writeBatch(db);
        batch.set(
          doc(db, 'homepageSections', secA.id),
          {
            sectionKey: secA.sectionKey,
            title: secA.title,
            subtitle: secA.subtitle || '',
            enabled: secA.enabled,
            sortOrder: secB.sortOrder,
            backgroundColor: secA.backgroundColor || '#FFFDF5',
            ctaLabel: secA.ctaLabel || '',
            ctaLink: secA.ctaLink || '',
            secondaryCtaLabel: secA.secondaryCtaLabel || '',
            secondaryCtaLink: secA.secondaryCtaLink || '',
            imageUrl: secA.imageUrl || '',
            ...(secA.content ? { content: secA.content } : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        batch.set(
          doc(db, 'homepageSections', secB.id),
          {
            sectionKey: secB.sectionKey,
            title: secB.title,
            subtitle: secB.subtitle || '',
            enabled: secB.enabled,
            sortOrder: secA.sortOrder,
            backgroundColor: secB.backgroundColor || '#FFFDF5',
            ctaLabel: secB.ctaLabel || '',
            ctaLink: secB.ctaLink || '',
            secondaryCtaLabel: secB.secondaryCtaLabel || '',
            secondaryCtaLink: secB.secondaryCtaLink || '',
            imageUrl: secB.imageUrl || '',
            ...(secB.content ? { content: secB.content } : {}),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        await batch.commit();
        await logAdminAction(actor.uid, actor.email, 'REORDER_SECTIONS', `${secA.id}<->${secB.id}`);
        await onReload();
        pushToast('success', 'Homepage section order updated.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to reorder sections.');
      } finally {
        setBusy(false);
      }
    };

    const toggleSection = async (sec: HomepageSection) => {
      setBusy(true);
      try {
        await setDoc(doc(db, 'homepageSections', sec.id), {
          sectionKey: sec.sectionKey,
          title: sec.title,
          subtitle: sec.subtitle || '',
          enabled: !sec.enabled,
          sortOrder: sec.sortOrder,
          backgroundColor: sec.backgroundColor || '#FFFDF5',
          ctaLabel: sec.ctaLabel || '',
          ctaLink: sec.ctaLink || '',
          secondaryCtaLabel: sec.secondaryCtaLabel || '',
          secondaryCtaLink: sec.secondaryCtaLink || '',
          imageUrl: sec.imageUrl || '',
          ...(sec.content ? { content: sec.content } : {}),
          updatedAt: serverTimestamp(),
        });
        await onReload();
        pushToast('success', `Section "${sec.sectionKey}" ${!sec.enabled ? 'enabled' : 'hidden'}.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to update section.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'sections', label: `Homepage Sections (${orderedSections.length})` },
            { id: 'menus', label: 'Navigation Menus' },
            { id: 'pages', label: `Pages & FAQ (${pages.length})` },
            { id: 'testimonials', label: `Testimonials (${testimonials.length})` },
            { id: 'announcement', label: 'Announcement Bar' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCmsTab(t.id as typeof cmsTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                cmsTab === t.id
                  ? 'bg-[#097308] text-white border-[#097308]'
                  : 'bg-white text-[#202820] border-[#E6E9DF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Homepage Sections Editor */}
        {cmsTab === 'sections' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#697568]">
                Reorder, toggle, or customize titles, subtitles, CTAs, and imagery for storefront sections.
              </p>
              <button
                type="button"
                onClick={() =>
                  setEditingSection({
                    sectionKey: 'custom_banner',
                    title: 'Seasonal Organic Harvest',
                    subtitle: 'Fresh batch curated in Savar, Dhaka',
                    enabled: true,
                    sortOrder: orderedSections.length + 1,
                    backgroundColor: '#EEF5E9',
                    ctaLabel: 'Explore Catalog',
                    ctaLink: '/shop',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#097308] text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
              </button>
            </div>

            <div className="bg-white border border-[#E6E9DF] rounded-xl divide-y divide-[#E6E9DF]/60">
              {orderedSections.map((sec, idx) => (
                <div key={sec.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono-num text-[#697568]">#{sec.sortOrder}</span>
                      <span className="px-2 py-0.5 rounded bg-[#EEF5E9] text-[#064F08] font-mono-num text-[11px]">
                        {sec.sectionKey}
                      </span>
                      <span className={`font-semibold ${sec.enabled ? 'text-[#097308]' : 'text-[#697568]'}`}>
                        {sec.enabled ? 'Active' : 'Hidden'}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-[#202820] mt-1 truncate">{sec.title}</p>
                    {sec.subtitle && <p className="text-xs text-[#697568] truncate">{sec.subtitle}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => void swapSections(idx, idx - 1)}
                      className="p-1.5 border border-[#E6E9DF] rounded-lg disabled:opacity-40"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === orderedSections.length - 1}
                      onClick={() => void swapSections(idx, idx + 1)}
                      className="p-1.5 border border-[#E6E9DF] rounded-lg disabled:opacity-40"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleSection(sec)}
                      className="px-3 py-1.5 rounded-lg border border-[#E6E9DF] text-xs font-semibold"
                    >
                      {sec.enabled ? 'Hide' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSection(sec)}
                      className="p-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08]"
                      title="Edit Section"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {editingSection && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!editingSection.title || !editingSection.sectionKey) return;
                    setBusy(true);
                    const id = editingSection.id || makeSafeId('sec');
                    try {
                      await setDoc(doc(db, 'homepageSections', id), {
                        sectionKey: editingSection.sectionKey.trim(),
                        title: editingSection.title.trim(),
                        subtitle: editingSection.subtitle || '',
                        enabled: editingSection.enabled !== false,
                        sortOrder: Number(editingSection.sortOrder || 1),
                        backgroundColor: editingSection.backgroundColor || '#FFFDF5',
                        ctaLabel: editingSection.ctaLabel || '',
                        ctaLink: editingSection.ctaLink || '',
                        secondaryCtaLabel: editingSection.secondaryCtaLabel || '',
                        secondaryCtaLink: editingSection.secondaryCtaLink || '',
                        imageUrl: editingSection.imageUrl || '',
                        ...(editingSection.content ? { content: editingSection.content } : {}),
                        updatedAt: serverTimestamp(),
                      });
                      await logAdminAction(actor.uid, actor.email, 'SAVE_HOMEPAGE_SECTION', id, editingSection.title);
                      setEditingSection(null);
                      await onReload();
                      pushToast('success', 'Homepage section saved.');
                    } catch (err) {
                      pushToast('error', err instanceof Error ? err.message : 'Failed to save section.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="bg-white rounded-2xl border border-[#E6E9DF] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-3 text-xs"
                >
                  <h3 className="font-display text-lg font-bold text-[#202820]">Edit Homepage Section</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Section Key</label>
                      <input
                        required
                        value={editingSection.sectionKey || ''}
                        onChange={(e) => setEditingSection({ ...editingSection, sectionKey: e.target.value })}
                        className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Background Color</label>
                      <input
                        value={editingSection.backgroundColor || '#FFFDF5'}
                        onChange={(e) => setEditingSection({ ...editingSection, backgroundColor: e.target.value })}
                        className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Title *</label>
                    <input
                      required
                      value={editingSection.title || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, title: e.target.value })}
                      className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Subtitle</label>
                    <textarea
                      rows={2}
                      value={editingSection.subtitle || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, subtitle: e.target.value })}
                      className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      value={editingSection.ctaLabel || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, ctaLabel: e.target.value })}
                      placeholder="Primary CTA Label"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                    <input
                      value={editingSection.ctaLink || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, ctaLink: e.target.value })}
                      placeholder="Primary CTA Link (/shop)"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                    <input
                      value={editingSection.secondaryCtaLabel || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, secondaryCtaLabel: e.target.value })}
                      placeholder="Secondary CTA Label"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                    <input
                      value={editingSection.secondaryCtaLink || ''}
                      onChange={(e) => setEditingSection({ ...editingSection, secondaryCtaLink: e.target.value })}
                      placeholder="Secondary CTA Link"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                  </div>
                  <input
                    value={editingSection.imageUrl || ''}
                    onChange={(e) => setEditingSection({ ...editingSection, imageUrl: e.target.value })}
                    placeholder="Section Image URL (/assets/aistudio/...)"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />

                  {editingSection.sectionKey === 'hero' && (
                    <div className="pt-3 mt-2 border-t border-[#E6E9DF] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm text-[#202820]">
                            Hero Animated Carousel Banners ({((editingSection.content?.banners as HeroBannerItem[] | undefined) || []).length})
                          </p>
                          <p className="text-[11px] text-[#697568]">
                            Add, reorder, upload images, or remove banners in the hero slider.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const existing = (editingSection.content?.banners as HeroBannerItem[] | undefined) || [];
                            const next: HeroBannerItem[] = [
                              ...existing,
                              {
                                id: makeSafeId('banner'),
                                tag: 'নতুন অফার',
                                title: 'নতুন ব্যানার শিরোনাম',
                                subtitle: 'খাঁটি ও প্রাকৃতিক পণ্য সরাসরি আপনার ঠিকানায়।',
                                imageUrl: '/assets/aistudio/image_1a4c7eba.png',
                                ctaLabel: 'এখনই দেখুন',
                                ctaLink: '/shop',
                              },
                            ];
                            setEditingSection({
                              ...editingSection,
                              content: { ...(editingSection.content || {}), banners: next },
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#097308] text-white font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Banner
                        </button>
                      </div>

                      <div className="space-y-3">
                        {((editingSection.content?.banners as HeroBannerItem[] | undefined) || []).map((banner, bIdx, allBanners) => {
                          const updateBanner = (patch: Partial<HeroBannerItem>) => {
                            const next = allBanners.map((b, i) => (i === bIdx ? { ...b, ...patch } : b));
                            setEditingSection({
                              ...editingSection,
                              content: { ...(editingSection.content || {}), banners: next },
                            });
                          };

                          return (
                            <div key={banner.id || bIdx} className="p-3 rounded-xl border border-[#E6E9DF] bg-[#FFFDF5] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#064F08]">Banner #{bIdx + 1}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={bIdx === 0}
                                    onClick={() => {
                                      const next = [...allBanners];
                                      [next[bIdx - 1], next[bIdx]] = [next[bIdx], next[bIdx - 1]];
                                      setEditingSection({
                                        ...editingSection,
                                        content: { ...(editingSection.content || {}), banners: next },
                                      });
                                    }}
                                    className="p-1 border border-[#E6E9DF] bg-white rounded disabled:opacity-40"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={bIdx === allBanners.length - 1}
                                    onClick={() => {
                                      const next = [...allBanners];
                                      [next[bIdx + 1], next[bIdx]] = [next[bIdx], next[bIdx + 1]];
                                      setEditingSection({
                                        ...editingSection,
                                        content: { ...(editingSection.content || {}), banners: next },
                                      });
                                    }}
                                    className="p-1 border border-[#E6E9DF] bg-white rounded disabled:opacity-40"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = allBanners.filter((_, i) => i !== bIdx);
                                      setEditingSection({
                                        ...editingSection,
                                        content: { ...(editingSection.content || {}), banners: next },
                                      });
                                    }}
                                    className="p-1 text-red-600 hover:bg-red-50 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  value={banner.tag || ''}
                                  onChange={(e) => updateBanner({ tag: e.target.value })}
                                  placeholder="Tag (যেমন: নতুন স্টক)"
                                  className="px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                                />
                                <input
                                  value={banner.title}
                                  onChange={(e) => updateBanner({ title: e.target.value })}
                                  placeholder="Banner Title *"
                                  className="px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                                />
                              </div>
                              <input
                                value={banner.subtitle || ''}
                                onChange={(e) => updateBanner({ subtitle: e.target.value })}
                                placeholder="Short Subtitle"
                                className="w-full px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  value={banner.ctaLabel || ''}
                                  onChange={(e) => updateBanner({ ctaLabel: e.target.value })}
                                  placeholder="Button Text (এখনই দেখুন)"
                                  className="px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                                />
                                <input
                                  value={banner.ctaLink || ''}
                                  onChange={(e) => updateBanner({ ctaLink: e.target.value })}
                                  placeholder="Button Link (/shop)"
                                  className="px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                                />
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  value={banner.imageUrl}
                                  onChange={(e) => updateBanner({ imageUrl: e.target.value })}
                                  placeholder="Banner Image URL"
                                  className="flex-1 px-2.5 py-1.5 bg-white border border-[#E6E9DF] rounded"
                                />
                                <label className="px-2.5 py-1.5 bg-[#EEF5E9] text-[#064F08] font-semibold rounded cursor-pointer whitespace-nowrap">
                                  {uploadingBannerIdx === bIdx ? 'Uploading...' : 'Upload'}
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      setUploadingBannerIdx(bIdx);
                                      try {
                                        const r = ref(storage, `banners/${Date.now()}_${file.name}`);
                                        await uploadBytes(r, file);
                                        const url = await getDownloadURL(r);
                                        updateBanner({ imageUrl: url });
                                        pushToast('success', 'Banner image uploaded.');
                                      } catch {
                                        pushToast('error', 'Failed to upload banner image.');
                                      } finally {
                                        setUploadingBannerIdx(null);
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingSection(null)}
                      className="px-4 py-2 border border-[#E6E9DF] rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 bg-[#097308] text-white font-semibold rounded-lg"
                    >
                      Save Section
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* Navigation Menus Editor */}
        {cmsTab === 'menus' && (
          <div className="bg-white border border-[#E6E9DF] rounded-xl p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {(['header', 'footer_quick', 'footer_service'] as const).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setEditingMenuLoc(loc)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border ${
                      editingMenuLoc === loc
                        ? 'bg-[#EEF5E9] text-[#064F08] border-[#097308]'
                        : 'border-[#E6E9DF] text-[#697568]'
                    }`}
                  >
                    {loc === 'header' ? 'Header Menu' : loc === 'footer_quick' ? 'Footer Quick Links' : 'Footer Service'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMenuDraft([...menuDraft, { label: 'New Link', labelBn: '', path: '/shop' }])}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            <div className="space-y-2">
              {menuDraft.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <input
                    value={item.label}
                    onChange={(e) => {
                      const next = [...menuDraft];
                      next[idx] = { ...item, label: e.target.value };
                      setMenuDraft(next);
                    }}
                    placeholder="English Label"
                    className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <input
                    value={item.labelBn || ''}
                    onChange={(e) => {
                      const next = [...menuDraft];
                      next[idx] = { ...item, labelBn: e.target.value };
                      setMenuDraft(next);
                    }}
                    placeholder="Bengali Label (optional)"
                    className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <input
                    value={item.path}
                    onChange={(e) => {
                      const next = [...menuDraft];
                      next[idx] = { ...item, path: e.target.value };
                      setMenuDraft(next);
                    }}
                    placeholder="Path (/shop)"
                    className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setMenuDraft(menuDraft.filter((_, k) => k !== idx))}
                    className="justify-self-start px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const docId =
                  editingMenuLoc === 'header'
                    ? 'nav_header'
                    : editingMenuLoc === 'footer_quick'
                    ? 'nav_footer_quick'
                    : 'nav_footer_service';
                try {
                  await setDoc(doc(db, 'navigationMenus', docId), {
                    location: editingMenuLoc,
                    items: menuDraft,
                    updatedAt: serverTimestamp(),
                  });
                  await logAdminAction(actor.uid, actor.email, 'UPDATE_MENU', docId);
                  await onReload();
                  pushToast('success', 'Navigation menu saved.');
                } catch (err) {
                  pushToast('error', err instanceof Error ? err.message : 'Failed to save menu.');
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#097308] text-white font-semibold"
            >
              <Save className="w-3.5 h-3.5" /> Save Menu
            </button>
          </div>
        )}

        {/* Pages & FAQ Editor */}
        {cmsTab === 'pages' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E6E9DF] rounded-xl divide-y divide-[#E6E9DF]/60">
              {pages.map((pg) => (
                <div key={pg.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-sm text-[#202820]">{pg.title}</p>
                    <p className="text-[#697568] font-mono-num">slug: {pg.slug}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingPage(pg)}
                    className="px-3 py-1.5 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold"
                  >
                    Edit Page
                  </button>
                </div>
              ))}
            </div>

            {editingPage && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!editingPage.slug || !editingPage.title) return;
                    setBusy(true);
                    const id = editingPage.id || makeSafeId('page');
                    try {
                      await setDoc(doc(db, 'pages', id), {
                        slug: editingPage.slug.trim(),
                        title: editingPage.title.trim(),
                        subtitle: editingPage.subtitle || '',
                        body: editingPage.body || '',
                        ...(editingPage.items ? { items: editingPage.items } : {}),
                        seoTitle: editingPage.seoTitle || '',
                        seoDescription: editingPage.seoDescription || '',
                        updatedAt: serverTimestamp(),
                      });
                      await logAdminAction(actor.uid, actor.email, 'UPDATE_PAGE', id, editingPage.slug);
                      setEditingPage(null);
                      await onReload();
                      pushToast('success', 'CMS page updated.');
                    } catch (err) {
                      pushToast('error', err instanceof Error ? err.message : 'Failed to save page.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="bg-white rounded-2xl border border-[#E6E9DF] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-3 text-xs"
                >
                  <h3 className="font-display text-lg font-bold">Edit Page — /{editingPage.slug}</h3>
                  <input
                    required
                    value={editingPage.title || ''}
                    onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                    placeholder="Page Title"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <input
                    value={editingPage.subtitle || ''}
                    onChange={(e) => setEditingPage({ ...editingPage, subtitle: e.target.value })}
                    placeholder="Subtitle"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <textarea
                    rows={6}
                    value={editingPage.body || ''}
                    onChange={(e) => setEditingPage({ ...editingPage, body: e.target.value })}
                    placeholder="Page Content Body"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />

                  {editingPage.slug === 'faq' && (
                    <div className="space-y-2 border-t border-[#E6E9DF] pt-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">FAQ Items</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPage({
                              ...editingPage,
                              items: [...(editingPage.items || []), { question: '', answer: '' }],
                            })
                          }
                          className="text-[#097308] font-semibold underline"
                        >
                          + Add Q&A
                        </button>
                      </div>
                      {(editingPage.items || []).map((qa, idx) => (
                        <div key={idx} className="p-2.5 border border-[#E6E9DF] rounded-lg space-y-1.5">
                          <input
                            value={qa.question}
                            onChange={(e) => {
                              const items = [...(editingPage.items || [])];
                              items[idx] = { ...qa, question: e.target.value };
                              setEditingPage({ ...editingPage, items });
                            }}
                            placeholder="Question"
                            className="w-full px-2.5 py-1.5 border border-[#E6E9DF] rounded"
                          />
                          <textarea
                            rows={2}
                            value={qa.answer}
                            onChange={(e) => {
                              const items = [...(editingPage.items || [])];
                              items[idx] = { ...qa, answer: e.target.value };
                              setEditingPage({ ...editingPage, items });
                            }}
                            placeholder="Answer"
                            className="w-full px-2.5 py-1.5 border border-[#E6E9DF] rounded"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingPage(null)}
                      className="px-4 py-2 border border-[#E6E9DF] rounded-lg"
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={busy} className="px-4 py-2 bg-[#097308] text-white font-semibold rounded-lg">
                      Save Page
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}


        {/* Testimonials CRUD */}
        {cmsTab === 'testimonials' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <div className="lg:col-span-7 bg-white border border-[#E6E9DF] rounded-xl divide-y divide-[#E6E9DF]/60">
              {testimonials.length === 0 ? (
                <p className="p-6 text-[#697568]">No curated customer testimonials added yet.</p>
              ) : (
                testimonials.map((t) => (
                  <div key={t.id} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#202820]">
                        {t.name} {t.location ? `· ${t.location}` : ''}
                      </p>
                      <p className="text-[#697568] mt-1">“{t.quote}”</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteDoc(doc(db, 'testimonials', t.id));
                        await onReload();
                      }}
                      className="text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await setDoc(doc(db, 'testimonials', makeSafeId('testi')), {
                  ...testiDraft,
                  createdAt: serverTimestamp(),
                });
                setTestiDraft({ name: '', location: '', quote: '', productName: '', active: true });
                await onReload();
                pushToast('success', 'Verified testimonial published.');
              }}
              className="lg:col-span-5 bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3"
            >
              <h3 className="font-semibold text-sm">Add Verified Customer Quote</h3>
              <input
                required
                value={testiDraft.name}
                onChange={(e) => setTestiDraft({ ...testiDraft, name: e.target.value })}
                placeholder="Customer Name *"
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={testiDraft.location}
                onChange={(e) => setTestiDraft({ ...testiDraft, location: e.target.value })}
                placeholder="District / City (e.g. Savar, Dhaka)"
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <textarea
                required
                rows={3}
                value={testiDraft.quote}
                onChange={(e) => setTestiDraft({ ...testiDraft, quote: e.target.value })}
                placeholder="Customer Quote *"
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <button type="submit" className="w-full py-2.5 bg-[#097308] text-white font-semibold rounded-xl">
                Add Testimonial
              </button>
            </form>
          </div>
        )}

        {/* Announcement Bar */}
        {cmsTab === 'announcement' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminSaveStoreSetting('announcement', annDraft as unknown as Record<string, unknown>, actor);
              await onReload();
              pushToast('success', 'Announcement bar updated.');
            }}
            className="bg-white border border-[#E6E9DF] rounded-xl p-6 max-w-xl space-y-4 text-xs"
          >
            <h3 className="font-semibold text-sm">Top Announcement Banner</h3>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={annDraft.enabled}
                onChange={(e) => setAnnDraft({ ...annDraft, enabled: e.target.checked })}
              />
              <span>Show announcement bar across storefront</span>
            </label>
            <input
              required
              value={annDraft.text}
              onChange={(e) => setAnnDraft({ ...annDraft, text: e.target.value })}
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              value={annDraft.link || ''}
              onChange={(e) => setAnnDraft({ ...annDraft, link: e.target.value })}
              placeholder="Target link (/shop)"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#097308] text-white font-semibold">
              Save Announcement
            </button>
          </form>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. THEME CUSTOMIZATION MODE
  // ---------------------------------------------------------------------------
  if (mode === 'theme') {
    const uploadLogoFile = async (file: File, target: 'logoLightUrl' | 'logoDarkUrl') => {
      setUploadingLogo(true);
      try {
        const storageRef = ref(storage, `branding/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '')}`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        setThemeDraft((prev) => ({ ...prev, [target]: url }));
        pushToast('success', 'Logo uploaded.');
      } catch {
        pushToast('error', 'Storage upload unavailable; paste an image URL instead.');
      } finally {
        setUploadingLogo(false);
      }
    };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await adminSaveStoreSetting('theme', themeDraft as unknown as Record<string, unknown>, actor);
              await onReload();
              pushToast('success', 'Theme settings applied across storefront.');
            } finally {
              setBusy(false);
            }
          }}
          className="lg:col-span-7 bg-white border border-[#E6E9DF] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#202820]">Brand & Theme Customization</h3>
            <button
              type="button"
              onClick={() => setThemeDraft(DEFAULT_THEME_SETTINGS)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E6E9DF] text-[#697568]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['primaryColor', 'Primary Color'],
                ['secondaryColor', 'Secondary Deep Green'],
                ['backgroundColor', 'Canvas Background'],
                ['textColor', 'Primary Text'],
                ['accentColor', 'Golden Accent'],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1">
                <label className="font-semibold block">{label}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={themeDraft[field]}
                    onChange={(e) => setThemeDraft({ ...themeDraft, [field]: e.target.value })}
                    className="w-10 h-9 rounded border border-[#E6E9DF] cursor-pointer"
                  />
                  <input
                    value={themeDraft[field]}
                    onChange={(e) => setThemeDraft({ ...themeDraft, [field]: e.target.value })}
                    className="flex-1 px-3 py-2 border border-[#E6E9DF] rounded-lg font-mono-num"
                  />
                </div>
              </div>
            ))}

            <div>
              <label className="font-semibold block mb-1">Border Radius ({themeDraft.borderRadius}px)</label>
              <input
                type="range"
                min={0}
                max={24}
                value={themeDraft.borderRadius}
                onChange={(e) => setThemeDraft({ ...themeDraft, borderRadius: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div>
              <label className="font-semibold block mb-1">Header Style</label>
              <select
                value={themeDraft.headerStyle}
                onChange={(e) => setThemeDraft({ ...themeDraft, headerStyle: e.target.value as ThemeSettings['headerStyle'] })}
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="editorial">Editorial</option>
                <option value="clean">Minimal Clean</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Footer Style</label>
              <select
                value={themeDraft.footerStyle}
                onChange={(e) => setThemeDraft({ ...themeDraft, footerStyle: e.target.value as ThemeSettings['footerStyle'] })}
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="forest">Forest Green</option>
                <option value="cream">Warm Cream</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Product Card</label>
              <select
                value={themeDraft.productCardStyle}
                onChange={(e) => setThemeDraft({ ...themeDraft, productCardStyle: e.target.value as ThemeSettings['productCardStyle'] })}
                className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
              >
                <option value="editorial">Editorial</option>
                <option value="compact">Compact</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#E6E9DF] bg-[#FFFDF5] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-[#202820]">মোবাইলে প্রোডাক্ট কলাম (Mobile Product Grid)</p>
                <p className="text-[11px] text-[#697568]">
                  মোবাইল স্ক্রিনে পণ্যগুলো ১ কলামে (বড় কার্ড) নাকি ২ কলামে (পাশাপাশি) দেখাবে তা বেছে নিন।
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setThemeDraft({ ...themeDraft, mobileProductColumns: 2 })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  (themeDraft.mobileProductColumns ?? 2) === 2
                    ? 'border-[#097308] bg-[#EEF5E9] text-[#064F08] ring-1 ring-[#097308]'
                    : 'border-[#E6E9DF] bg-white text-[#202820] hover:border-[#097308]/50'
                }`}
              >
                <p className="font-bold">২ কলাম (পাশাপাশি)</p>
                <p className="text-[11px] opacity-80 mt-0.5">এক সাথে বেশি পণ্য দেখা যায়</p>
              </button>
              <button
                type="button"
                onClick={() => setThemeDraft({ ...themeDraft, mobileProductColumns: 1 })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  themeDraft.mobileProductColumns === 1
                    ? 'border-[#097308] bg-[#EEF5E9] text-[#064F08] ring-1 ring-[#097308]'
                    : 'border-[#E6E9DF] bg-white text-[#202820] hover:border-[#097308]/50'
                }`}
              >
                <p className="font-bold">১ কলাম (বড় কার্ড)</p>
                <p className="text-[11px] opacity-80 mt-0.5">প্রতি সারিতে একটি বড় কার্ড</p>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E6E9DF]">
            <label className="font-semibold block">Light Header Logo URL</label>
            <div className="flex gap-2">
              <input
                value={themeDraft.logoLightUrl}
                onChange={(e) => setThemeDraft({ ...themeDraft, logoLightUrl: e.target.value })}
                className="flex-1 px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <label className="px-3 py-2 rounded-lg bg-[#EEF5E9] text-[#064F08] font-semibold cursor-pointer shrink-0">
                {uploadingLogo ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadLogoFile(f, 'logoLightUrl');
                  }}
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#097308] text-white font-semibold"
          >
            Save & Publish Theme
          </button>
        </form>

        {/* Live Theme Preview */}
        <div className="lg:col-span-5 space-y-4">
          <div
            className="p-6 border border-[#E6E9DF]"
            style={{
              backgroundColor: themeDraft.backgroundColor,
              color: themeDraft.textColor,
              borderRadius: `${themeDraft.borderRadius}px`,
            }}
          >
            <img src={themeDraft.logoLightUrl} alt="Logo Preview" className="h-10 w-auto object-contain mb-4" />
            <p className="text-[11px] font-semibold" style={{ color: themeDraft.primaryColor }}>
              Live Theme Preview
            </p>
            <h4 className="font-display text-2xl font-bold mt-1">Pure Organic Pantry</h4>
            <p className="text-xs opacity-75 mt-2">
              Previewing typography contrast, card radius ({themeDraft.borderRadius}px), and mobile grid ({(themeDraft.mobileProductColumns ?? 2) === 1 ? '1 Column' : '2 Columns'}).
            </p>
            <div className="mt-4 flex gap-2">
              <span
                className="px-4 py-2 text-white font-semibold"
                style={{
                  backgroundColor: themeDraft.primaryColor,
                  borderRadius: `${themeDraft.borderRadius}px`,
                }}
              >
                Shop Now
              </span>
              <span
                className="px-4 py-2 font-semibold"
                style={{
                  backgroundColor: themeDraft.accentColor,
                  color: themeDraft.textColor,
                  borderRadius: `${themeDraft.borderRadius}px`,
                }}
              >
                Featured
              </span>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E6E9DF]">
              <p className="text-[11px] font-semibold mb-2">
                Mobile Grid Preview ({(themeDraft.mobileProductColumns ?? 2) === 1 ? '১ কলাম' : '২ কলাম'})
              </p>
              <div className={`grid gap-2 ${(themeDraft.mobileProductColumns ?? 2) === 1 ? 'grid-cols-1 max-w-[180px]' : 'grid-cols-2 max-w-[240px]'}`}>
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="bg-white border border-[#E6E9DF] p-2 space-y-1.5"
                    style={{ borderRadius: `${themeDraft.borderRadius}px` }}
                  >
                    <div className="h-12 bg-[#EEF5E9] rounded" />
                    <div className="h-2.5 w-3/4 bg-[#E6E9DF] rounded" />
                    <div className="h-5 rounded bg-[#097308] text-white text-[9px] font-bold flex items-center justify-center">
                      কিনুন
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. BUSINESS, SHIPPING ZONES & PAYMENT SETTINGS MODE
  // ---------------------------------------------------------------------------
  if (mode === 'settings') {
    return (
      <div className="space-y-6 text-xs">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'business', label: 'Business & Contact Info' },
            { id: 'shipping', label: `Shipping Zones (${shippingZones.length})` },
            { id: 'payments', label: 'Payments & API Integration Status' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSettingsTab(t.id as typeof settingsTab)}
              className={`px-4 py-2 rounded-xl font-semibold border ${
                settingsTab === t.id
                  ? 'bg-[#097308] text-white border-[#097308]'
                  : 'bg-white text-[#202820] border-[#E6E9DF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {settingsTab === 'business' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminSaveStoreSetting('public', bizDraft as unknown as Record<string, unknown>, actor);
              await onReload();
              pushToast('success', 'Business settings updated.');
            }}
            className="bg-white border border-[#E6E9DF] rounded-xl p-6 max-w-3xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Business Profile & Invoice Footer</h3>
              <button
                type="button"
                onClick={() => setBizDraft(DEFAULT_BUSINESS_SETTINGS)}
                className="text-[#697568] underline"
              >
                Reset Defaults
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={bizDraft.storeName}
                onChange={(e) => setBizDraft({ ...bizDraft, storeName: e.target.value })}
                placeholder="Store Name"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.storeNameBn}
                onChange={(e) => setBizDraft({ ...bizDraft, storeNameBn: e.target.value })}
                placeholder="Bengali Store Name"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.ownerName}
                onChange={(e) => setBizDraft({ ...bizDraft, ownerName: e.target.value })}
                placeholder="Owner Name"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.address}
                onChange={(e) => setBizDraft({ ...bizDraft, address: e.target.value })}
                placeholder="Store Address"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.phone}
                onChange={(e) => setBizDraft({ ...bizDraft, phone: e.target.value })}
                placeholder="Phone (+8801797968146)"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.whatsapp}
                onChange={(e) => setBizDraft({ ...bizDraft, whatsapp: e.target.value })}
                placeholder="WhatsApp (+8801797968146)"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.email}
                onChange={(e) => setBizDraft({ ...bizDraft, email: e.target.value })}
                placeholder="Support Email"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
              <input
                value={bizDraft.facebookUrl}
                onChange={(e) => setBizDraft({ ...bizDraft, facebookUrl: e.target.value })}
                placeholder="Facebook Page URL"
                className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              value={bizDraft.footerDescription}
              onChange={(e) => setBizDraft({ ...bizDraft, footerDescription: e.target.value })}
              placeholder="Footer Store Description"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              value={bizDraft.invoiceFooter}
              onChange={(e) => setBizDraft({ ...bizDraft, invoiceFooter: e.target.value })}
              placeholder="Invoice Footer Note"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={bizDraft.showWhatsAppFloat}
                onChange={(e) => setBizDraft({ ...bizDraft, showWhatsAppFloat: e.target.checked })}
              />
              <span>Show floating WhatsApp order button on storefront</span>
            </label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#097308] text-white font-semibold">
              Save Business Settings
            </button>
          </form>
        )}

        {settingsTab === 'shipping' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setEditingZone({
                    name: '',
                    code: 'custom_zone',
                    districts: [],
                    baseCharge: 100,
                    perKgCharge: 20,
                    freeShippingThreshold: 3500,
                    codAvailable: true,
                    estimatedDays: '2–3 Days',
                    active: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#097308] text-white font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Delivery Zone
              </button>
            </div>

            <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                    <th className="p-3">Zone Name</th>
                    <th className="p-3">Base Charge</th>
                    <th className="p-3">Per Extra Kg</th>
                    <th className="p-3">Free Over</th>
                    <th className="p-3">COD</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E9DF]/60">
                  {shippingZones.map((z) => (
                    <tr key={z.id}>
                      <td className="p-3 font-semibold text-[#202820]">
                        {z.name}
                        <span className="block text-[11px] text-[#697568] font-normal">
                          {z.estimatedDays} · {z.districts.join(', ')}
                        </span>
                      </td>
                      <td className="p-3 font-mono-num">{formatBDT(z.baseCharge)}</td>
                      <td className="p-3 font-mono-num">{formatBDT(z.perKgCharge || 0)}</td>
                      <td className="p-3 font-mono-num">{formatBDT(z.freeShippingThreshold || 0)}</td>
                      <td className="p-3">{z.codAvailable ? 'Yes' : 'No'}</td>
                      <td className="p-3">{z.active ? 'Active' : 'Inactive'}</td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingZone(z)}
                          className="p-1.5 bg-[#EEF5E9] text-[#064F08] rounded"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'shippingZones', z.id));
                            await onReload();
                          }}
                          className="p-1.5 bg-red-50 text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {editingZone && (
              <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!editingZone.name || !editingZone.code) return;
                    const id = editingZone.id || makeSafeId('zone');
                    await setDoc(doc(db, 'shippingZones', id), {
                      name: editingZone.name,
                      code: editingZone.code,
                      districts: editingZone.districts || [],
                      baseCharge: Number(editingZone.baseCharge || 0),
                      perKgCharge: Number(editingZone.perKgCharge || 0),
                      freeShippingThreshold: Number(editingZone.freeShippingThreshold || 0),
                      codAvailable: editingZone.codAvailable !== false,
                      estimatedDays: editingZone.estimatedDays || '2–3 Days',
                      active: editingZone.active !== false,
                      updatedAt: serverTimestamp(),
                    });
                    setEditingZone(null);
                    await onReload();
                    pushToast('success', 'Shipping zone saved.');
                  }}
                  className="bg-white rounded-2xl border border-[#E6E9DF] max-w-md w-full p-6 space-y-3"
                >
                  <h3 className="font-display text-lg font-bold">Shipping Zone</h3>
                  <input
                    required
                    value={editingZone.name || ''}
                    onChange={(e) => setEditingZone({ ...editingZone, name: e.target.value })}
                    placeholder="Zone Name"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <input
                    required
                    value={editingZone.code || ''}
                    onChange={(e) => setEditingZone({ ...editingZone, code: e.target.value })}
                    placeholder="Code (savar, inside_dhaka, outside_dhaka)"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <input
                    value={(editingZone.districts || []).join(', ')}
                    onChange={(e) =>
                      setEditingZone({
                        ...editingZone,
                        districts: e.target.value.split(',').map((d) => d.trim()).filter(Boolean),
                      })
                    }
                    placeholder="Districts (comma-separated)"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={editingZone.baseCharge ?? 0}
                      onChange={(e) => setEditingZone({ ...editingZone, baseCharge: Number(e.target.value) })}
                      placeholder="Base ৳"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                    <input
                      type="number"
                      value={editingZone.perKgCharge ?? 0}
                      onChange={(e) => setEditingZone({ ...editingZone, perKgCharge: Number(e.target.value) })}
                      placeholder="Extra/kg ৳"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                    <input
                      type="number"
                      value={editingZone.freeShippingThreshold ?? 0}
                      onChange={(e) =>
                        setEditingZone({ ...editingZone, freeShippingThreshold: Number(e.target.value) })
                      }
                      placeholder="Free >= ৳"
                      className="px-3 py-2 border border-[#E6E9DF] rounded-lg"
                    />
                  </div>
                  <input
                    value={editingZone.estimatedDays || ''}
                    onChange={(e) => setEditingZone({ ...editingZone, estimatedDays: e.target.value })}
                    placeholder="Estimated Days (e.g. 24 Hours)"
                    className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                  />
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={editingZone.codAvailable !== false}
                        onChange={(e) => setEditingZone({ ...editingZone, codAvailable: e.target.checked })}
                      />
                      <span>COD Allowed</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={editingZone.active !== false}
                        onChange={(e) => setEditingZone({ ...editingZone, active: e.target.checked })}
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={() => setEditingZone(null)} className="px-4 py-2 border rounded-lg">
                      Cancel
                    </button>
                    <button type="submit" className="px-4 py-2 bg-[#097308] text-white font-semibold rounded-lg">
                      Save Zone
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {settingsTab === 'payments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const codOnlyPayload: PaymentPublicSettings = {
                  ...DEFAULT_PAYMENT_SETTINGS,
                  codEnabled: true,
                  codInstructions:
                    payDraft.codInstructions?.trim() || DEFAULT_PAYMENT_SETTINGS.codInstructions,
                  bkashEnabled: false,
                  nagadEnabled: false,
                  sslcommerzEnabled: false,
                };
                setPayDraft(codOnlyPayload);
                await adminSaveStoreSetting('paymentPublic', codOnlyPayload as unknown as Record<string, unknown>, actor);
                await onReload();
                pushToast('success', 'Cash on Delivery settings saved.');
              }}
              className="lg:col-span-6 bg-white border border-[#E6E9DF] rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Checkout Payment Method (COD Only)</h3>
                <button
                  type="button"
                  onClick={() => setPayDraft(DEFAULT_PAYMENT_SETTINGS)}
                  className="text-[#697568] underline"
                >
                  Reset Default
                </button>
              </div>
              <div className="p-4 rounded-xl border border-[#097308] bg-[#EEF5E9] space-y-1">
                <div className="flex items-center gap-2 font-bold text-[#064F08]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ক্যাশ অন ডেলিভারি (Cash on Delivery) — সক্রিয়</span>
                </div>
                <p className="text-[11px] text-[#202820]/80">
                  চেকআউট পেইজে শুধুমাত্র ক্যাশ অন ডেলিভারি চালু আছে। অনলাইন পেমেন্ট গেটওয়ে বর্তমানে বন্ধ রাখা হয়েছে।
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block text-[#202820]">
                  ক্যাশ অন ডেলিভারি নির্দেশনা (Checkout Note)
                </label>
                <textarea
                  rows={2}
                  value={payDraft.codInstructions}
                  onChange={(e) => setPayDraft({ ...payDraft, codInstructions: e.target.value })}
                  placeholder="পণ্য হাতে পেয়ে যাচাই করে ডেলিভারি ম্যানকে টাকা পরিশোধ করুন।"
                  className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
                />
              </div>

              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#097308] text-white font-semibold">
                Save Payment Settings
              </button>
            </form>

            {/* Server Environment Variable Verification Panel */}
            <div className="lg:col-span-6 bg-white border border-[#E6E9DF] rounded-xl p-6 space-y-4">
              <h3 className="font-display text-lg font-bold">Server Gateway & Courier API Readiness</h3>
              {!integrations ? (
                <p className="text-[#697568]">Checking server integration configuration...</p>
              ) : (
                <div className="space-y-4">
                  {(
                    [
                      ['Payment Gateways', integrations.payments],
                      ['Bangladesh Couriers', integrations.couriers],
                      ['Customer Notifications', integrations.notifications],
                    ] as const
                  ).map(([groupName, groupMap]) => (
                    <div key={groupName} className="space-y-2">
                      <h4 className="font-semibold text-[#202820]">{groupName}</h4>
                      <div className="space-y-1.5">
                        {Object.entries(groupMap).map(([key, cap]) => (
                          <div
                            key={key}
                            className="p-2.5 rounded-lg border border-[#E6E9DF] bg-[#FFFDF5] flex items-start justify-between gap-2"
                          >
                            <div>
                              <span className="font-semibold uppercase">{key}</span>
                              {!cap.configured && cap.requiredEnvVars && (
                                <p className="text-[11px] text-[#697568] mt-0.5">
                                  Needs env: {cap.requiredEnvVars.join(', ')}
                                </p>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 font-semibold shrink-0 ${
                                cap.configured ? 'text-[#097308]' : 'text-amber-700'
                              }`}
                            >
                              {cap.configured ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5" /> Missing Env
                                </>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 4. ROLES, ADMIN USERS & AUDIT LOGS MODE
  // ---------------------------------------------------------------------------
  return (
    <div className="space-y-6 text-xs">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setRolesTab('users')}
          className={`px-4 py-2 rounded-xl font-semibold border ${
            rolesTab === 'users' ? 'bg-[#097308] text-white border-[#097308]' : 'bg-white border-[#E6E9DF]'
          }`}
        >
          Admin Staff & RBAC ({adminUsers.length})
        </button>
        <button
          type="button"
          onClick={() => setRolesTab('audit')}
          className={`px-4 py-2 rounded-xl font-semibold border ${
            rolesTab === 'audit' ? 'bg-[#097308] text-white border-[#097308]' : 'bg-white border-[#E6E9DF]'
          }`}
        >
          Audit Activity Logs ({auditLogs.length})
        </button>
      </div>

      {rolesTab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                  <th className="p-3">Admin Email / UID</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E9DF]/60">
                {adminUsers.map((adm) => (
                  <tr key={adm.uid}>
                    <td className="p-3">
                      <p className="font-semibold text-[#202820]">{adm.email}</p>
                      <p className="font-mono-num text-[11px] text-[#697568]">{adm.uid}</p>
                    </td>
                    <td className="p-3 font-semibold text-[#097308]">{adm.role}</td>
                    <td className="p-3">{adm.active ? 'Active' : 'Suspended'}</td>
                    <td className="p-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'adminUsers', adm.uid), {
                            active: !adm.active,
                            updatedAt: serverTimestamp(),
                          });
                          await logAdminAction(actor.uid, actor.email, 'TOGGLE_ADMIN_STATUS', adm.uid);
                          await onReload();
                        }}
                        className="px-2.5 py-1 border border-[#E6E9DF] rounded-lg"
                      >
                        {adm.active ? 'Suspend' : 'Activate'}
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
              const uid = newAdmin.uid.trim();
              if (!/^[a-zA-Z0-9_-]{4,128}$/.test(uid)) {
                pushToast('error', 'Provide the user Firebase Auth UID (from Customer CRM / Firebase Console).');
                return;
              }
              await setDoc(doc(db, 'adminUsers', uid), {
                uid,
                email: newAdmin.email.trim(),
                displayName: newAdmin.displayName.trim(),
                role: newAdmin.role,
                permissions: newAdmin.permissions,
                active: newAdmin.active,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              await logAdminAction(actor.uid, actor.email, 'ASSIGN_ADMIN_ROLE', uid, `${newAdmin.email} -> ${newAdmin.role}`);
              setNewAdmin({
                uid: '',
                email: '',
                displayName: '',
                role: 'Order Manager',
                permissions: ROLE_DEFAULT_PERMS['Order Manager'],
                active: true,
              });
              await onReload();
              pushToast('success', 'Admin role assigned.');
            }}
            className="lg:col-span-5 bg-white border border-[#E6E9DF] rounded-xl p-5 space-y-3"
          >
            <h3 className="font-semibold text-sm">Assign Admin Staff Role</h3>
            <input
              required
              value={newAdmin.uid}
              onChange={(e) => setNewAdmin({ ...newAdmin, uid: e.target.value })}
              placeholder="Firebase User UID *"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg font-mono-num"
            />
            <input
              required
              type="email"
              value={newAdmin.email}
              onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
              placeholder="Verified Staff Email *"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <input
              value={newAdmin.displayName}
              onChange={(e) => setNewAdmin({ ...newAdmin, displayName: e.target.value })}
              placeholder="Staff Display Name"
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg"
            />
            <select
              value={newAdmin.role}
              onChange={(e) => {
                const role = e.target.value as AdminRoleName;
                setNewAdmin({ ...newAdmin, role, permissions: ROLE_DEFAULT_PERMS[role] });
              }}
              className="w-full px-3 py-2 border border-[#E6E9DF] rounded-lg bg-white"
            >
              {(Object.keys(ROLE_DEFAULT_PERMS) as AdminRoleName[]).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 border border-[#E6E9DF] rounded-lg">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm.key} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={newAdmin.permissions.includes(perm.key)}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...newAdmin.permissions, perm.key]
                        : newAdmin.permissions.filter((p) => p !== perm.key);
                      setNewAdmin({ ...newAdmin, permissions: next });
                    }}
                  />
                  <span className="truncate">{perm.label}</span>
                </label>
              ))}
            </div>
            <button type="submit" className="w-full py-2.5 bg-[#097308] text-white font-semibold rounded-xl">
              Save Admin Staff
            </button>
          </form>
        </div>
      )}

      {rolesTab === 'audit' && (
        <div className="bg-white border border-[#E6E9DF] rounded-xl overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-[#697568] border-b border-[#E6E9DF] bg-[#FFFDF5]">
                <th className="p-3">Time (Asia/Dhaka)</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Target</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E9DF]/60">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-3 text-[#697568]">{formatDhakaDateTime(log.createdAt)}</td>
                  <td className="p-3 font-medium">{log.actorEmail}</td>
                  <td className="p-3 font-mono-num font-semibold text-[#097308]">{log.action}</td>
                  <td className="p-3 font-mono-num">{log.target}</td>
                  <td className="p-3 text-[#697568]">{log.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
