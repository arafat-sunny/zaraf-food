import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_ANNOUNCEMENT,
  DEFAULT_BLOG_POSTS,
  DEFAULT_BUSINESS_SETTINGS,
  DEFAULT_CATEGORIES,
  DEFAULT_CMS_PAGES,
  DEFAULT_HOMEPAGE_SECTIONS,
  DEFAULT_NAVIGATION_MENUS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_PRODUCTS,
  DEFAULT_SHIPPING_ZONES,
  DEFAULT_TESTIMONIALS,
  DEFAULT_THEME_SETTINGS,
} from '../data/defaultCatalog';
import type {
  AdminUser,
  AnnouncementSettings,
  AppNotification,
  AuditLog,
  BlogPost,
  CartItem,
  Category,
  CmsPage,
  Coupon,
  Expense,
  HomepageSection,
  InventoryMovement,
  NavigationMenu,
  Order,
  OrderStatus,
  OrderTrackingSnapshot,
  PaymentPublicSettings,
  Product,
  ProductReview,
  PublicBusinessSettings,
  Purchase,
  ReturnRequest,
  Shipment,
  ShippingZone,
  Supplier,
  Testimonial,
  ThemeSettings,
  UserAddress,
  UserProfile,
} from '../types/ecommerce';
import { normalizeBdPhone } from '../utils/bangladesh';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface StorefrontBundle {
  categories: Category[];
  products: Product[];
  shippingZones: ShippingZone[];
  homepageSections: HomepageSection[];
  navigationMenus: NavigationMenu[];
  pages: CmsPage[];
  blogPosts: BlogPost[];
  testimonials: Testimonial[];
  businessSettings: PublicBusinessSettings;
  themeSettings: ThemeSettings;
  paymentSettings: PaymentPublicSettings;
  announcement: AnnouncementSettings;
  seeded: boolean;
}

export async function fetchStorefrontBundle(includeUnpublished = false): Promise<StorefrontBundle> {
  try {
    const [
      catSnap,
      prodSnap,
      zoneSnap,
      secSnap,
      navSnap,
      pageSnap,
      blogSnap,
      testiSnap,
      settingsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'categories'), where('enabled', '==', true), limit(50))).catch(() => null),
      includeUnpublished
        ? getDocs(query(collection(db, 'products'), limit(150))).catch(() => null)
        : getDocs(query(collection(db, 'products'), where('published', '==', true), where('archived', '==', false), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'shippingZones'), where('active', '==', true), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'homepageSections'), where('enabled', '==', true), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'navigationMenus'), where('location', 'in', ['header', 'footer_quick', 'footer_service']), limit(10))).catch(() => null),
      getDocs(query(collection(db, 'pages'), limit(20))).catch(() => null),
      includeUnpublished
        ? getDocs(query(collection(db, 'blogPosts'), limit(50))).catch(() => null)
        : getDocs(query(collection(db, 'blogPosts'), where('published', '==', true), limit(30))).catch(() => null),
      getDocs(query(collection(db, 'testimonials'), where('active', '==', true), limit(20))).catch(() => null),
      getDocs(query(collection(db, 'storeSettings'), where('key', 'in', ['public', 'theme', 'announcement', 'paymentPublic']), limit(10))).catch(() => null),
    ]);

    const categories =
      catSnap && !catSnap.empty
        ? catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })).sort((a, b) => a.sortOrder - b.sortOrder)
        : DEFAULT_CATEGORIES;

    const products =
      prodSnap && !prodSnap.empty
        ? prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
        : DEFAULT_PRODUCTS;

    const shippingZones =
      zoneSnap && !zoneSnap.empty
        ? zoneSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShippingZone, 'id'>) }))
        : DEFAULT_SHIPPING_ZONES;

    const homepageSections =
      secSnap && !secSnap.empty
        ? secSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HomepageSection, 'id'>) })).sort((a, b) => a.sortOrder - b.sortOrder)
        : DEFAULT_HOMEPAGE_SECTIONS;

    const navigationMenus =
      navSnap && !navSnap.empty
        ? navSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NavigationMenu, 'id'>) }))
        : DEFAULT_NAVIGATION_MENUS;

    const pages =
      pageSnap && !pageSnap.empty
        ? pageSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsPage, 'id'>) }))
        : DEFAULT_CMS_PAGES;

    const blogPosts =
      blogSnap && !blogSnap.empty
        ? blogSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
        : DEFAULT_BLOG_POSTS;

    const testimonials =
      testiSnap && !testiSnap.empty
        ? testiSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) }))
        : DEFAULT_TESTIMONIALS;

    let businessSettings = DEFAULT_BUSINESS_SETTINGS;
    let themeSettings = DEFAULT_THEME_SETTINGS;
    let announcement = DEFAULT_ANNOUNCEMENT;
    let paymentSettings = DEFAULT_PAYMENT_SETTINGS;

    if (settingsSnap && !settingsSnap.empty) {
      for (const docSnap of settingsSnap.docs) {
        const payload = docSnap.data() as { key: string; data: Record<string, unknown> };
        if (payload.key === 'public') businessSettings = { ...DEFAULT_BUSINESS_SETTINGS, ...payload.data } as PublicBusinessSettings;
        if (payload.key === 'theme') themeSettings = { ...DEFAULT_THEME_SETTINGS, ...payload.data } as ThemeSettings;
        if (payload.key === 'announcement') announcement = { ...DEFAULT_ANNOUNCEMENT, ...payload.data } as AnnouncementSettings;
        if (payload.key === 'paymentPublic') paymentSettings = { ...DEFAULT_PAYMENT_SETTINGS, ...payload.data } as PaymentPublicSettings;
      }
    }

    const seeded = Boolean(prodSnap && !prodSnap.empty);

    return {
      categories,
      products,
      shippingZones,
      homepageSections,
      navigationMenus,
      pages,
      blogPosts,
      testimonials,
      businessSettings,
      themeSettings,
      paymentSettings,
      announcement,
      seeded,
    };
  } catch {
    return {
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      shippingZones: DEFAULT_SHIPPING_ZONES,
      homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
      navigationMenus: DEFAULT_NAVIGATION_MENUS,
      pages: DEFAULT_CMS_PAGES,
      blogPosts: DEFAULT_BLOG_POSTS,
      testimonials: DEFAULT_TESTIMONIALS,
      businessSettings: DEFAULT_BUSINESS_SETTINGS,
      themeSettings: DEFAULT_THEME_SETTINGS,
      paymentSettings: DEFAULT_PAYMENT_SETTINGS,
      announcement: DEFAULT_ANNOUNCEMENT,
      seeded: false,
    };
  }
}

export async function seedInitialDatabase(actorUid: string, actorEmail: string): Promise<void> {
  try {
    const batch1 = writeBatch(db);
    for (const cat of DEFAULT_CATEGORIES) {
      const { id, ...rest } = cat;
      batch1.set(doc(db, 'categories', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    for (const prod of DEFAULT_PRODUCTS) {
      const { id, ...rest } = prod;
      batch1.set(doc(db, 'products', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    for (const zone of DEFAULT_SHIPPING_ZONES) {
      const { id, ...rest } = zone;
      batch1.set(doc(db, 'shippingZones', id), { ...rest, updatedAt: serverTimestamp() });
    }
    await batch1.commit();

    const batch2 = writeBatch(db);
    for (const sec of DEFAULT_HOMEPAGE_SECTIONS) {
      const { id, ...rest } = sec;
      batch2.set(doc(db, 'homepageSections', id), { ...rest, updatedAt: serverTimestamp() });
    }
    for (const nav of DEFAULT_NAVIGATION_MENUS) {
      const { id, ...rest } = nav;
      batch2.set(doc(db, 'navigationMenus', id), { ...rest, updatedAt: serverTimestamp() });
    }
    for (const pg of DEFAULT_CMS_PAGES) {
      const { id, ...rest } = pg;
      batch2.set(doc(db, 'pages', id), { ...rest, updatedAt: serverTimestamp() });
    }
    for (const post of DEFAULT_BLOG_POSTS) {
      const { id, ...rest } = post;
      batch2.set(doc(db, 'blogPosts', id), { ...rest, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    batch2.set(doc(db, 'storeSettings', 'public'), { key: 'public', data: DEFAULT_BUSINESS_SETTINGS, updatedAt: serverTimestamp() });
    batch2.set(doc(db, 'storeSettings', 'theme'), { key: 'theme', data: DEFAULT_THEME_SETTINGS, updatedAt: serverTimestamp() });
    batch2.set(doc(db, 'storeSettings', 'announcement'), { key: 'announcement', data: DEFAULT_ANNOUNCEMENT, updatedAt: serverTimestamp() });
    batch2.set(doc(db, 'storeSettings', 'paymentPublic'), { key: 'paymentPublic', data: DEFAULT_PAYMENT_SETTINGS, updatedAt: serverTimestamp() });
    batch2.set(doc(db, 'auditLogs', makeSafeId('log')), {
      actorUid,
      actorEmail,
      action: 'SEED_DATABASE',
      target: 'storefront',
      details: 'Initialized ZARAF FOOD starter catalog, CMS sections, shipping zones, and settings.',
      createdAt: serverTimestamp(),
    });
    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedInitialDatabase');
  }
}

// -----------------------------------------------------------------------------
// Cart, Wishlist, Profile & Addresses
// -----------------------------------------------------------------------------
export async function syncUserProfileOnLogin(uid: string, email: string, displayName: string, photoURL?: string): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const profile: UserProfile = {
        uid,
        email,
        displayName: displayName || email.split('@')[0],
        photoURL: photoURL || '',
        blocked: false,
        deletionRequested: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, profile);
      return profile;
    }
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateOwnProfile(uid: string, patch: { displayName?: string; phone?: string; deletionRequested?: boolean }): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function loadUserCart(uid: string): Promise<{ items: CartItem[]; couponCode?: string }> {
  try {
    const snap = await getDoc(doc(db, 'carts', uid));
    if (!snap.exists()) return { items: [] };
    const data = snap.data() as { items?: CartItem[]; couponCode?: string };
    return { items: data.items || [], couponCode: data.couponCode };
  } catch {
    return { items: [] };
  }
}

export async function saveUserCart(uid: string, items: CartItem[], couponCode?: string): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      items,
      updatedAt: serverTimestamp(),
    };
    if (couponCode) payload.couponCode = couponCode;
    await setDoc(doc(db, 'carts', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `carts/${uid}`);
  }
}

export async function loadUserWishlist(uid: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'wishlists', uid));
    if (!snap.exists()) return [];
    return ((snap.data() as { productIds?: string[] }).productIds) || [];
  } catch {
    return [];
  }
}

export async function saveUserWishlist(uid: string, productIds: string[]): Promise<void> {
  try {
    await setDoc(doc(db, 'wishlists', uid), {
      userId: uid,
      productIds: productIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wishlists/${uid}`);
  }
}

export async function fetchUserAddresses(uid: string): Promise<UserAddress[]> {
  try {
    const snap = await getDocs(query(collection(db, 'userAddresses'), where('userId', '==', uid), limit(20)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserAddress, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'userAddresses');
  }
}

export async function saveUserAddress(uid: string, address: Omit<UserAddress, 'id' | 'userId' | 'createdAt' | 'updatedAt'>, existingId?: string): Promise<void> {
  const id = existingId || makeSafeId('addr');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'userAddresses', id), { ...address, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'userAddresses', id), {
        ...address,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userAddresses/${id}`);
  }
}

export async function deleteUserAddress(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'userAddresses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `userAddresses/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Orders, Coupons & Public Order Tracking
// -----------------------------------------------------------------------------
export async function validateCouponCode(
  rawCode: string,
  subtotal: number,
  items: CartItem[]
): Promise<{ valid: boolean; coupon?: Coupon; discountAmount: number; freeShipping: boolean; message: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code || !/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return { valid: false, discountAmount: 0, freeShipping: false, message: 'Invalid coupon format.' };
  }
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (!snap.exists()) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'Coupon code not found.' };
    }
    const coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
    if (!coupon.active) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'This coupon is currently inactive.' };
    }
    const now = new Date().toISOString().slice(0, 10);
    if (coupon.startDate && now < coupon.startDate) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'This coupon campaign has not started yet.' };
    }
    if (coupon.expiryDate && now > coupon.expiryDate) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'This coupon has expired.' };
    }
    if (coupon.usageLimit && coupon.usedCount && coupon.usedCount >= coupon.usageLimit) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'Coupon usage limit reached.' };
    }
    if (subtotal < coupon.minPurchase) {
      return {
        valid: false,
        discountAmount: 0,
        freeShipping: false,
        message: `Minimum order of ৳${coupon.minPurchase} required for this coupon.`,
      };
    }

    let eligibleAmount = subtotal;
    if (coupon.type === 'product' && coupon.targetId) {
      eligibleAmount = items
        .filter((i) => i.productId === coupon.targetId)
        .reduce((acc, i) => acc + i.price * i.quantity, 0);
    } else if (coupon.type === 'category' && coupon.targetId) {
      eligibleAmount = items
        .filter((i) => i.categoryId === coupon.targetId)
        .reduce((acc, i) => acc + i.price * i.quantity, 0);
    }

    if (eligibleAmount <= 0 && (coupon.type === 'product' || coupon.type === 'category')) {
      return { valid: false, discountAmount: 0, freeShipping: false, message: 'No eligible items in cart for this coupon.' };
    }

    if (coupon.type === 'free_shipping') {
      return { valid: true, coupon, discountAmount: 0, freeShipping: true, message: 'Free delivery applied!' };
    }

    let discountAmount = 0;
    if (coupon.type === 'percentage') {
      discountAmount = Math.round((eligibleAmount * coupon.value) / 100);
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    } else {
      discountAmount = Math.min(eligibleAmount, coupon.value);
    }

    return {
      valid: true,
      coupon,
      discountAmount,
      freeShipping: false,
      message: `Coupon ${coupon.code} applied (-৳${discountAmount}).`,
    };
  } catch {
    return { valid: false, discountAmount: 0, freeShipping: false, message: 'Unable to verify coupon right now.' };
  }
}

export async function placeOrder(input: {
  userId?: string | null;
  isGuest: boolean;
  customerName: string;
  phone: string;
  altPhone?: string;
  email?: string;
  division: string;
  district: string;
  upazila: string;
  area?: string;
  fullAddress: string;
  orderNotes?: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryCharge: number;
  total: number;
  paymentMethod: string;
}): Promise<{ orderId: string; orderNumber: string }> {
  const nowDate = new Date();
  const ymd = nowDate.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  const orderNumber = `ZF-${ymd}-${rand}`;
  const orderId = makeSafeId('ord');
  const normPhone = normalizeBdPhone(input.phone);
  const initialHistory = [
    {
      status: 'Pending' as OrderStatus,
      note: 'Order submitted by customer.',
      timestamp: nowDate.toISOString(),
      actor: input.isGuest ? 'Guest Checkout' : input.customerName,
    },
  ];

  const orderDoc: Record<string, unknown> = {
    orderNumber,
    isGuest: input.isGuest,
    customerName: input.customerName.trim().slice(0, 120),
    phone: normPhone,
    division: input.division,
    district: input.district,
    upazila: input.upazila,
    fullAddress: input.fullAddress.trim().slice(0, 400),
    items: input.items,
    subtotal: input.subtotal,
    discount: input.discount,
    deliveryCharge: input.deliveryCharge,
    total: input.total,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'pending',
    status: 'Pending',
    statusHistory: initialHistory,
    codCollected: false,
    stockDeducted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.userId) orderDoc.userId = input.userId;
  if (input.altPhone) orderDoc.altPhone = normalizeBdPhone(input.altPhone);
  if (input.email) orderDoc.email = input.email.trim().slice(0, 200);
  if (input.area) orderDoc.area = input.area.trim().slice(0, 100);
  if (input.orderNotes) orderDoc.orderNotes = input.orderNotes.trim().slice(0, 500);
  if (input.couponCode) orderDoc.couponCode = input.couponCode.trim().toUpperCase();

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDoc);
    batch.set(doc(db, 'orderTracking', orderNumber), {
      orderNumber,
      status: 'Pending',
      paymentStatus: 'pending',
      district: input.district,
      statusHistory: initialHistory,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', makeSafeId('notif')), {
      audience: 'admin',
      type: 'new_order',
      title: `New Order ${orderNumber}`,
      message: `${input.customerName} placed a ৳${input.total} order (${input.district}).`,
      link: '/admin/orders',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { orderId, orderNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function fetchOrderTracking(orderNumber: string): Promise<OrderTrackingSnapshot | null> {
  const cleaned = orderNumber.trim().toUpperCase();
  if (!cleaned || !/^[A-Z0-9_-]{4,40}$/.test(cleaned)) return null;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', cleaned));
    if (!snap.exists()) return null;
    return snap.data() as OrderTrackingSnapshot;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `orderTracking/${cleaned}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch {
    // Fallback if composite index is still building
    const snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', uid), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  }
}

// -----------------------------------------------------------------------------
// Reviews & Returns
// -----------------------------------------------------------------------------
export async function fetchApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'productReviews'),
        where('productId', '==', productId),
        where('status', '==', 'approved'),
        limit(30)
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) }));
  } catch {
    return [];
  }
}

export async function submitProductReview(input: {
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
}): Promise<void> {
  const id = makeSafeId('rev');
  try {
    await setDoc(doc(db, 'productReviews', id), {
      productId: input.productId,
      userId: input.userId,
      authorName: input.authorName.slice(0, 100),
      rating: input.rating,
      comment: input.comment.trim().slice(0, 1500),
      verifiedPurchase: input.verifiedPurchase,
      status: 'pending',
      reported: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `productReviews/${id}`);
  }
}

export async function fetchUserReturns(uid: string): Promise<ReturnRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'returns'), where('userId', '==', uid), limit(30)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) }));
  } catch {
    return [];
  }
}

export async function submitReturnRequest(input: {
  orderId: string;
  orderNumber: string;
  userId: string;
  reason: string;
  requestType: 'return' | 'refund';
  amount?: number;
}): Promise<void> {
  const id = makeSafeId('ret');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'returns', id), {
      orderId: input.orderId,
      orderNumber: input.orderNumber,
      userId: input.userId,
      reason: input.reason.trim().slice(0, 800),
      requestType: input.requestType,
      ...(typeof input.amount === 'number' ? { amount: input.amount } : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', makeSafeId('notif')), {
      audience: 'admin',
      type: 'return_request',
      title: `Return/Refund Request for ${input.orderNumber}`,
      message: input.reason.slice(0, 200),
      link: '/admin/orders',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `returns/${id}`);
  }
}

export async function subscribeNewsletter(email: string): Promise<void> {
  const id = makeSafeId('sub');
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), {
      email: email.trim().toLowerCase().slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${id}`);
  }
}

// -----------------------------------------------------------------------------
// Admin Services (RBAC Protected via Firestore Rules)
// -----------------------------------------------------------------------------
export async function fetchAdminDashboardData() {
  const [
    ordersSnap,
    usersSnap,
    productsSnap,
    categoriesSnap,
    couponsSnap,
    movementsSnap,
    suppliersSnap,
    purchasesSnap,
    expensesSnap,
    shipmentsSnap,
    returnsSnap,
    reviewsSnap,
    notifsSnap,
    adminsSnap,
    auditSnap,
    zonesSnap,
    sectionsSnap,
    pagesSnap,
    blogsSnap,
    testisSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'orders'), limit(200))).catch(() => null),
    getDocs(query(collection(db, 'users'), limit(200))).catch(() => null),
    getDocs(query(collection(db, 'products'), limit(200))).catch(() => null),
    getDocs(query(collection(db, 'categories'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'coupons'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'inventoryMovements'), limit(150))).catch(() => null),
    getDocs(query(collection(db, 'suppliers'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'purchases'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'expenses'), limit(150))).catch(() => null),
    getDocs(query(collection(db, 'shipments'), limit(150))).catch(() => null),
    getDocs(query(collection(db, 'returns'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'productReviews'), limit(150))).catch(() => null),
    getDocs(query(collection(db, 'notifications'), where('audience', '==', 'admin'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'adminUsers'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'auditLogs'), limit(100))).catch(() => null),
    getDocs(query(collection(db, 'shippingZones'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'homepageSections'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'pages'), limit(30))).catch(() => null),
    getDocs(query(collection(db, 'blogPosts'), limit(50))).catch(() => null),
    getDocs(query(collection(db, 'testimonials'), limit(50))).catch(() => null),
  ]);

  return {
    orders: ordersSnap ? ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })) : [],
    customers: usersSnap ? usersSnap.docs.map((d) => ({ ...(d.data() as UserProfile) })) : [],
    products: productsSnap ? productsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })) : [],
    categories: categoriesSnap ? categoriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })) : [],
    coupons: couponsSnap ? couponsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })) : [],
    movements: movementsSnap ? movementsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryMovement, 'id'>) })) : [],
    suppliers: suppliersSnap ? suppliersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Supplier, 'id'>) })) : [],
    purchases: purchasesSnap ? purchasesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Purchase, 'id'>) })) : [],
    expenses: expensesSnap ? expensesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })) : [],
    shipments: shipmentsSnap ? shipmentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shipment, 'id'>) })) : [],
    returns: returnsSnap ? returnsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReturnRequest, 'id'>) })) : [],
    reviews: reviewsSnap ? reviewsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductReview, 'id'>) })) : [],
    notifications: notifsSnap ? notifsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })) : [],
    adminUsers: adminsSnap ? adminsSnap.docs.map((d) => d.data() as AdminUser) : [],
    auditLogs: auditSnap ? auditSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })) : [],
    shippingZones: zonesSnap ? zonesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShippingZone, 'id'>) })) : [],
    homepageSections: sectionsSnap ? sectionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HomepageSection, 'id'>) })).sort((a, b) => a.sortOrder - b.sortOrder) : [],
    pages: pagesSnap ? pagesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsPage, 'id'>) })) : [],
    blogPosts: blogsSnap ? blogsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) })) : [],
    testimonials: testisSnap ? testisSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) })) : [],
  };
}

export async function logAdminAction(actorUid: string, actorEmail: string, action: string, target: string, details = ''): Promise<void> {
  try {
    await setDoc(doc(db, 'auditLogs', makeSafeId('log')), {
      actorUid,
      actorEmail,
      action: action.slice(0, 120),
      target: target.slice(0, 200),
      details: details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('Audit log write skipped:', err);
  }
}

export async function adminUpsertProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  existingId: string | undefined,
  actor: { uid: string; email: string }
): Promise<string> {
  const id = existingId || makeSafeId('prod');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'products', id), { ...product, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'products', id), {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminAction(actor.uid, actor.email, existingId ? 'UPDATE_PRODUCT' : 'CREATE_PRODUCT', id, product.name);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
  }
}

export async function adminDeleteProduct(id: string, actor: { uid: string; email: string }): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
    await logAdminAction(actor.uid, actor.email, 'DELETE_PRODUCT', id);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
  }
}

export async function adminUpdateOrderAndInventory(params: {
  orderId: string;
  newStatus: OrderStatus;
  note?: string;
  courierProvider?: string;
  trackingId?: string;
  paymentStatus?: Order['paymentStatus'];
  codCollected?: boolean;
  internalNotes?: string;
  customerNotes?: string;
  actor: { uid: string; email: string };
}): Promise<void> {
  const { orderId, newStatus, note, courierProvider, trackingId, paymentStatus, codCollected, internalNotes, customerNotes, actor } = params;
  const orderRef = doc(db, 'orders', orderId);
  const deductStatuses: OrderStatus[] = ['Confirmed', 'Processing', 'Ready to Ship', 'Shipped', 'Out for Delivery', 'Delivered'];
  const restoreStatuses: OrderStatus[] = ['Cancelled', 'Returned', 'Refunded'];

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order document does not exist.');
      const order = orderSnap.data() as Order;
      const shouldDeduct = !order.stockDeducted && deductStatuses.includes(newStatus);
      const shouldRestore = order.stockDeducted && restoreStatuses.includes(newStatus);

      const productSnaps = new Map<string, Product>();
      if (shouldDeduct || shouldRestore) {
        for (const item of order.items) {
          const pRef = doc(db, 'products', item.productId);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists()) {
            productSnaps.set(item.productId, pSnap.data() as Product);
          }
        }
      }

      if (shouldDeduct) {
        for (const item of order.items) {
          const prod = productSnaps.get(item.productId);
          if (prod) {
            const nextStock = Math.max(0, (prod.stock || 0) - item.quantity);
            tx.update(doc(db, 'products', item.productId), {
              stock: nextStock,
              salesCount: (prod.salesCount || 0) + item.quantity,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'inventoryMovements', makeSafeId('mov')), {
              productId: item.productId,
              productName: item.name,
              sku: item.sku,
              type: 'order_deduct',
              quantityDelta: -item.quantity,
              reason: `Order ${order.orderNumber} ${newStatus}`,
              performedBy: actor.uid,
              createdAt: serverTimestamp(),
            });
          }
        }
      } else if (shouldRestore) {
        for (const item of order.items) {
          const prod = productSnaps.get(item.productId);
          if (prod) {
            const nextStock = (prod.stock || 0) + item.quantity;
            tx.update(doc(db, 'products', item.productId), {
              stock: nextStock,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'inventoryMovements', makeSafeId('mov')), {
              productId: item.productId,
              productName: item.name,
              sku: item.sku,
              type: 'order_restore',
              quantityDelta: item.quantity,
              reason: `Order ${order.orderNumber} ${newStatus}`,
              performedBy: actor.uid,
              createdAt: serverTimestamp(),
            });
          }
        }
      }

      const nextHistory = [
        ...(order.statusHistory || []),
        {
          status: newStatus,
          note: note || `Status updated to ${newStatus}`,
          timestamp: new Date().toISOString(),
          actor: actor.email,
        },
      ];

      const nextStockDeducted = shouldDeduct ? true : shouldRestore ? false : order.stockDeducted;
      const nextPaymentStatus = paymentStatus ?? order.paymentStatus;
      const nextCourier = courierProvider !== undefined ? courierProvider : order.courierProvider;
      const nextTracking = trackingId !== undefined ? trackingId : order.trackingId;

      const updatePayload: Record<string, unknown> = {
        status: newStatus,
        statusHistory: nextHistory,
        stockDeducted: nextStockDeducted,
        paymentStatus: nextPaymentStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextCourier !== undefined) updatePayload.courierProvider = nextCourier;
      if (nextTracking !== undefined) updatePayload.trackingId = nextTracking;
      if (codCollected !== undefined) updatePayload.codCollected = codCollected;
      if (internalNotes !== undefined) updatePayload.internalNotes = internalNotes;
      if (customerNotes !== undefined) updatePayload.customerNotes = customerNotes;

      tx.update(orderRef, updatePayload);

      const trackRef = doc(db, 'orderTracking', order.orderNumber);
      const trackPayload: Record<string, unknown> = {
        orderNumber: order.orderNumber,
        status: newStatus,
        paymentStatus: nextPaymentStatus,
        district: order.district,
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      };
      if (nextCourier) trackPayload.courierProvider = nextCourier;
      if (nextTracking) trackPayload.trackingId = nextTracking;
      tx.set(trackRef, trackPayload, { merge: true });

      if (order.userId) {
        tx.set(doc(db, 'notifications', makeSafeId('notif')), {
          audience: 'customer',
          targetUserId: order.userId,
          type: 'order_update',
          title: `Order ${order.orderNumber}: ${newStatus}`,
          message: note || `Your order status is now ${newStatus}.`,
          link: `/account`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }
    });

    await logAdminAction(actor.uid, actor.email, 'UPDATE_ORDER', orderId, `Status -> ${newStatus}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminAdjustInventory(params: {
  productId: string;
  productName: string;
  sku: string;
  type: InventoryMovement['type'];
  delta: number;
  reason: string;
  actor: { uid: string; email: string };
}): Promise<void> {
  const { productId, productName, sku, type, delta, reason, actor } = params;
  try {
    await runTransaction(db, async (tx) => {
      const pRef = doc(db, 'products', productId);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) throw new Error('Product not found.');
      const curStock = (pSnap.data() as Product).stock || 0;
      const nextStock = Math.max(0, curStock + delta);
      tx.update(pRef, { stock: nextStock, updatedAt: serverTimestamp() });
      tx.set(doc(db, 'inventoryMovements', makeSafeId('mov')), {
        productId,
        productName,
        sku,
        type,
        quantityDelta: delta,
        reason: reason.slice(0, 300),
        performedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    });
    await logAdminAction(actor.uid, actor.email, 'ADJUST_INVENTORY', productId, `${type} (${delta})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function adminSaveStoreSetting(key: string, data: Record<string, unknown>, actor: { uid: string; email: string }): Promise<void> {
  try {
    await setDoc(doc(db, 'storeSettings', key), {
      key,
      data,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actor.uid, actor.email, 'UPDATE_SETTING', key);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `storeSettings/${key}`);
  }
}
