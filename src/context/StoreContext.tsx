import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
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
  DEFAULT_THEME_SETTINGS,
} from '../data/defaultCatalog';
import {
  fetchStorefrontBundle,
  loadUserCart,
  loadUserWishlist,
  saveUserCart,
  saveUserWishlist,
  syncUserProfileOnLogin,
} from '../services/firestoreService';
import type {
  AdminPermission,
  AdminUser,
  AnnouncementSettings,
  BlogPost,
  CartItem,
  Category,
  CmsPage,
  HomepageSection,
  NavigationMenu,
  PaymentPublicSettings,
  Product,
  PublicBusinessSettings,
  ShippingZone,
  Testimonial,
  ThemeSettings,
  UserProfile,
} from '../types/ecommerce';
import { BOOTSTRAP_ADMIN_EMAILS } from '../utils/bangladesh';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  adminRecord: AdminUser | null;
  hasPermission: (perm: AdminPermission) => boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  loadingStorefront: boolean;
  seeded: boolean;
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
  refreshStorefront: (includeUnpublished?: boolean) => Promise<void>;
  cart: CartItem[];
  couponCode: string;
  setCouponCode: (code: string) => void;
  addToCart: (item: CartItem, options?: { openDrawer?: boolean; silent?: boolean }) => void;
  updateCartQuantity: (productId: string, variationId: string | undefined, delta: number) => void;
  removeFromCart: (productId: string, variationId?: string) => void;
  clearCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'zaraf_guest_cart_v1';
const WISHLIST_STORAGE_KEY = 'zaraf_guest_wishlist_v1';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminUser | null>(null);

  const [loadingStorefront, setLoadingStorefront] = useState(true);
  const [seeded, setSeeded] = useState(false);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>(DEFAULT_SHIPPING_ZONES);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>(DEFAULT_HOMEPAGE_SECTIONS);
  const [navigationMenus, setNavigationMenus] = useState<NavigationMenu[]>(DEFAULT_NAVIGATION_MENUS);
  const [pages, setPages] = useState<CmsPage[]>(DEFAULT_CMS_PAGES);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(DEFAULT_BLOG_POSTS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [businessSettings, setBusinessSettings] = useState<PublicBusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<PaymentPublicSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [announcement, setAnnouncement] = useState<AnnouncementSettings>(DEFAULT_ANNOUNCEMENT);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [couponCode, setCouponCode] = useState('');
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshStorefront = useCallback(async (includeUnpublished = false) => {
    setLoadingStorefront(true);
    const bundle = await fetchStorefrontBundle(includeUnpublished);
    setCategories(bundle.categories);
    setProducts(bundle.products);
    setShippingZones(bundle.shippingZones);
    setHomepageSections(bundle.homepageSections);
    setNavigationMenus(bundle.navigationMenus);
    setPages(bundle.pages);
    setBlogPosts(bundle.blogPosts);
    setTestimonials(bundle.testimonials);
    setBusinessSettings(bundle.businessSettings);
    setThemeSettings(bundle.themeSettings);
    setPaymentSettings(bundle.paymentSettings);
    setAnnouncement(bundle.announcement);
    setSeeded(bundle.seeded);
    setLoadingStorefront(false);
  }, []);

  useEffect(() => {
    void refreshStorefront(false);
  }, [refreshStorefront]);

  // Apply dynamic admin theme settings to CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--zf-primary', themeSettings.primaryColor);
    root.style.setProperty('--zf-primary-deep', themeSettings.secondaryColor);
    root.style.setProperty('--zf-cream', themeSettings.backgroundColor);
    root.style.setProperty('--zf-ink', themeSettings.textColor);
    root.style.setProperty('--zf-gold', themeSettings.accentColor);
    root.style.setProperty('--zf-radius', `${themeSettings.borderRadius}px`);
  }, [themeSettings]);

  // Complete Google redirect sign-in if popup was blocked
  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          pushToast('success', 'গুগল অ্যাকাউন্ট দিয়ে সফলভাবে লগইন হয়েছে।');
        }
      })
      .catch((err: unknown) => {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/unauthorized-domain') {
          pushToast(
            'error',
            `এই ডোমেইনটি (${window.location.hostname}) Firebase Authorized Domains-এ যোগ করা নেই।`
          );
        } else if (err instanceof Error) {
          pushToast('error', err.message);
        }
      });
  }, [pushToast]);

  // Auth listener & cart/wishlist merge
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser && firebaseUser.emailVerified) {
        try {
          const prof = await syncUserProfileOnLogin(
            firebaseUser.uid,
            firebaseUser.email || '',
            firebaseUser.displayName || '',
            firebaseUser.photoURL || ''
          );
          setUserProfile(prof);

          // Check admin privileges
          const admSnap = await getDoc(doc(db, 'adminUsers', firebaseUser.uid)).catch(() => null);
          if (admSnap && admSnap.exists()) {
            setAdminRecord(admSnap.data() as AdminUser);
          } else {
            setAdminRecord(null);
          }

          // Merge guest cart into Firestore cart
          const remoteCart = await loadUserCart(firebaseUser.uid);
          setCart((localCart) => {
            const merged = [...remoteCart.items];
            for (const item of localCart) {
              const idx = merged.findIndex(
                (m) => m.productId === item.productId && m.variationId === item.variationId
              );
              if (idx >= 0) {
                merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + item.quantity };
              } else {
                merged.push(item);
              }
            }
            if (localCart.length > 0) {
              void saveUserCart(firebaseUser.uid, merged, remoteCart.couponCode);
              localStorage.removeItem(CART_STORAGE_KEY);
            }
            return merged;
          });

          const remoteWishlist = await loadUserWishlist(firebaseUser.uid);
          setWishlist((localWish) => {
            const combined = Array.from(new Set([...remoteWishlist, ...localWish]));
            if (localWish.length > 0) {
              void saveUserWishlist(firebaseUser.uid, combined);
              localStorage.removeItem(WISHLIST_STORAGE_KEY);
            }
            return combined;
          });
        } catch {
          // Graceful fallback if rules block unverified or temporary offline state
        }
      } else {
        setUserProfile(null);
        setAdminRecord(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isBootstrapAdmin = Boolean(
    user?.emailVerified &&
      user.email &&
      BOOTSTRAP_ADMIN_EMAILS.includes(user.email.toLowerCase())
  );

  const isAdmin = Boolean(
    isBootstrapAdmin || (user?.emailVerified && adminRecord?.active)
  );

  const hasPermission = useCallback(
    (perm: AdminPermission): boolean => {
      if (isBootstrapAdmin) return true;
      if (!adminRecord || !adminRecord.active) return false;
      if (adminRecord.role === 'Super Admin' || adminRecord.role === 'Administrator') return true;
      return adminRecord.permissions.includes(perm);
    },
    [adminRecord, isBootstrapAdmin]
  );

  const persistCart = useCallback(
    (next: CartItem[], nextCoupon?: string) => {
      setCart(next);
      if (user && user.emailVerified) {
        void saveUserCart(user.uid, next, nextCoupon ?? couponCode);
      } else {
        try {
          localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    [couponCode, user]
  );

  const addToCart = useCallback(
    (item: CartItem, options?: { openDrawer?: boolean; silent?: boolean }) => {
      const shouldOpen = options?.openDrawer ?? true;
      const silent = options?.silent ?? false;
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === item.productId && i.variationId === item.variationId
        );
        const next =
          idx >= 0
            ? prev.map((i, k) => (k === idx ? { ...i, quantity: i.quantity + item.quantity } : i))
            : [...prev, item];
        if (user && user.emailVerified) {
          void saveUserCart(user.uid, next, couponCode);
        } else {
          try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Ignore
          }
        }
        return next;
      });
      if (!silent) {
        pushToast('success', `${item.nameBn || item.name} আপনার ব্যাগে যোগ করা হয়েছে।`);
      }
      if (shouldOpen) {
        setCartDrawerOpen(true);
      } else {
        setCartDrawerOpen(false);
      }
    },
    [couponCode, pushToast, user]
  );

  const updateCartQuantity = useCallback(
    (productId: string, variationId: string | undefined, delta: number) => {
      const next = cart
        .map((i) =>
          i.productId === productId && i.variationId === variationId
            ? { ...i, quantity: Math.max(0, i.quantity + delta) }
            : i
        )
        .filter((i) => i.quantity > 0);
      persistCart(next);
    },
    [cart, persistCart]
  );

  const removeFromCart = useCallback(
    (productId: string, variationId?: string) => {
      const next = cart.filter(
        (i) => !(i.productId === productId && i.variationId === variationId)
      );
      persistCart(next);
    },
    [cart, persistCart]
  );

  const clearCart = useCallback(() => {
    setCouponCode('');
    persistCart([], '');
  }, [persistCart]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const exists = wishlist.includes(productId);
      const next = exists ? wishlist.filter((id) => id !== productId) : [...wishlist, productId];
      setWishlist(next);
      if (user && user.emailVerified) {
        void saveUserWishlist(user.uid, next);
      } else {
        try {
          localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
      }
      pushToast('info', exists ? 'পছন্দের তালিকা থেকে সরানো হয়েছে।' : 'পছন্দের তালিকায় যোগ করা হয়েছে।');
    },
    [pushToast, user, wishlist]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('success', 'গুগল অ্যাকাউন্ট দিয়ে সফলভাবে লগইন হয়েছে।');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        pushToast('info', 'পপ-আপ ব্লক হয়েছে — রিডাইরেক্টের মাধ্যমে গুগল লগইন খোলা হচ্ছে...');
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        const msg = `এই ডোমেইনটি (${window.location.hostname}) Firebase Authentication → Settings → Authorized domains-এ যোগ করতে হবে।`;
        pushToast('error', msg);
        throw new Error(msg);
      }
      if (code === 'auth/operation-not-allowed') {
        const msg = 'Firebase Console-এ Google Sign-In প্রোভাইডারটি চালু (Enable) করা নেই।';
        pushToast('error', msg);
        throw new Error(msg);
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        pushToast('info', 'গুগল লগইন উইন্ডো বন্ধ করা হয়েছে।');
        return;
      }
      const fallbackMsg = err instanceof Error ? err.message : 'গুগল দিয়ে লগইন করা যায়নি।';
      pushToast('error', fallbackMsg);
      throw new Error(fallbackMsg);
    }
  }, [pushToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      if (!cred.user.emailVerified) {
        pushToast('info', 'অনুগ্রহ করে আপনার ইমেইলে যাওয়া লিংকে ক্লিক করে অ্যাকাউন্ট নিশ্চিত করুন।');
      } else {
        pushToast('success', 'জারাফ ফুডে আপনাকে স্বাগতম!');
      }
    },
    [pushToast]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      await sendEmailVerification(cred.user);
      pushToast('success', 'অ্যাকাউন্ট তৈরি হয়েছে! ইমেইল যাচাই করার লিংক পাঠানো হয়েছে।');
    },
    [pushToast]
  );

  const sendResetPassword = useCallback(
    async (email: string) => {
      await sendPasswordResetEmail(auth, email);
      pushToast('success', 'পাসওয়ার্ড রিসেট করার লিংক ইমেইলে পাঠানো হয়েছে।');
    },
    [pushToast]
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    pushToast('success', 'ভেরিফিকেশন লিংক পুনরায় পাঠানো হয়েছে।');
  }, [pushToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    pushToast('info', 'আপনি লগআউট করেছেন।');
  }, [pushToast]);

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      userProfile,
      isAdmin,
      adminRecord,
      hasPermission,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendResetPassword,
      resendVerification,
      logout,
      loadingStorefront,
      seeded,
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
      refreshStorefront,
      cart,
      couponCode,
      setCouponCode,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      wishlist,
      toggleWishlist,
      cartDrawerOpen,
      setCartDrawerOpen,
      searchOpen,
      setSearchOpen,
      quickViewProduct,
      setQuickViewProduct,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      addToCart,
      adminRecord,
      announcement,
      authReady,
      blogPosts,
      businessSettings,
      cart,
      cartDrawerOpen,
      categories,
      clearCart,
      couponCode,
      dismissToast,
      hasPermission,
      homepageSections,
      isAdmin,
      loadingStorefront,
      logout,
      navigationMenus,
      pages,
      paymentSettings,
      products,
      pushToast,
      quickViewProduct,
      refreshStorefront,
      registerWithEmail,
      removeFromCart,
      resendVerification,
      searchOpen,
      seeded,
      sendResetPassword,
      shippingZones,
      signInWithEmail,
      signInWithGoogle,
      testimonials,
      themeSettings,
      toasts,
      toggleWishlist,
      updateCartQuantity,
      user,
      userProfile,
      wishlist,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
