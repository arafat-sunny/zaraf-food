export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Refunded';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

export type AdminRoleName =
  | 'Super Admin'
  | 'Administrator'
  | 'Order Manager'
  | 'Product Manager'
  | 'Inventory Manager'
  | 'Customer Support'
  | 'Content Editor';

export type AdminPermission =
  | 'overview.view'
  | 'products.manage'
  | 'categories.manage'
  | 'orders.manage'
  | 'customers.manage'
  | 'inventory.manage'
  | 'coupons.manage'
  | 'cms.manage'
  | 'theme.manage'
  | 'settings.manage'
  | 'payments.manage'
  | 'shipping.manage'
  | 'reports.view'
  | 'suppliers.manage'
  | 'expenses.manage'
  | 'reviews.manage'
  | 'roles.manage';

export interface ProductVariation {
  id: string;
  label: string; // e.g., "250g", "500g", "1kg"
  sku: string;
  regularPrice: number;
  salePrice?: number;
  stock: number;
  weightGrams: number;
  imageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  nameBn?: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName?: string;
  brand?: string;
  productType?: string;
  regularPrice: number;
  salePrice?: number;
  costPrice?: number;
  stock: number;
  lowStockThreshold?: number;
  weightGrams?: number;
  images: string[];
  variations?: ProductVariation[];
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  nutritionalInfo?: string;
  storageInstructions?: string;
  originInfo?: string;
  packagingInfo?: string;
  deliveryNote?: string;
  featured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  published: boolean;
  archived: boolean;
  salesCount?: number;
  ratingAvg?: number;
  reviewCount?: number;
  seoTitle?: string;
  seoDescription?: string;
  keywords?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  nameBn?: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  sortOrder: number;
  enabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  variationId?: string;
  variationLabel?: string;
  sku: string;
  name: string;
  nameBn?: string;
  image: string;
  price: number;
  regularPrice: number;
  quantity: number;
  weightGrams: number;
  categoryId: string;
}

export interface OrderStatusEntry {
  status: OrderStatus;
  note?: string;
  timestamp: string;
  actor?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  isGuest: boolean;
  customerName: string;
  phone: string;
  altPhone?: string;
  email?: string;
  division?: string;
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
  paymentStatus: PaymentStatus;
  transactionId?: string;
  status: OrderStatus;
  statusHistory: OrderStatusEntry[];
  courierProvider?: string;
  trackingId?: string;
  codCollected?: boolean;
  stockDeducted: boolean;
  internalNotes?: string;
  customerNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTrackingSnapshot {
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  courierProvider?: string;
  trackingId?: string;
  district?: string;
  statusHistory: OrderStatusEntry[];
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoURL?: string;
  blocked: boolean;
  internalNotes?: string;
  deletionRequested?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  area?: string;
  streetAddress: string;
  postalCode?: string;
  deliveryInstructions?: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName?: string;
  role: AdminRoleName;
  permissions: AdminPermission[];
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed' | 'free_shipping' | 'product' | 'category';
  value: number;
  minPurchase: number;
  maxDiscount?: number;
  usageLimit?: number;
  usedCount?: number;
  perCustomerLimit?: number;
  targetId?: string;
  startDate?: string;
  expiryDate?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShippingZone {
  id: string;
  name: string;
  code: string;
  districts: string[];
  baseCharge: number;
  perKgCharge?: number;
  freeShippingThreshold?: number;
  codAvailable: boolean;
  estimatedDays: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface Shipment {
  id: string;
  orderId: string;
  orderNumber: string;
  courierProvider: string;
  trackingId: string;
  status: string;
  mode: 'api' | 'manual';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  imageUrl?: string;
  verifiedPurchase: boolean;
  status: 'pending' | 'approved' | 'rejected';
  reported: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  reason: string;
  requestType: 'return' | 'refund';
  amount?: number;
  status: 'pending' | 'approved' | 'rejected' | 'refunded';
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  productsSupplied?: string;
  outstandingBalance: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Purchase {
  id: string;
  supplierId: string;
  supplierName?: string;
  productId: string;
  productName?: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  purchaseDate: string;
  notes?: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  category:
    | 'Product purchasing'
    | 'Packaging'
    | 'Delivery'
    | 'Marketing'
    | 'Staff'
    | 'Rent'
    | 'Utilities'
    | 'Other expenses';
  amount: number;
  date: string;
  paymentMethod: string;
  description?: string;
  attachmentUrl?: string;
  createdAt?: unknown;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sku?: string;
  type: 'stock_in' | 'stock_out' | 'damaged' | 'order_deduct' | 'order_restore' | 'adjustment';
  quantityDelta: number;
  reason?: string;
  performedBy: string;
  createdAt?: unknown;
}

export interface HeroBannerItem {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  ctaLabel?: string;
  ctaLink?: string;
  tag?: string;
}

export interface HomepageSection {
  id: string;
  sectionKey: string;
  title: string;
  subtitle?: string;
  enabled: boolean;
  sortOrder: number;
  backgroundColor?: string;
  ctaLabel?: string;
  ctaLink?: string;
  secondaryCtaLabel?: string;
  secondaryCtaLink?: string;
  imageUrl?: string;
  content?: Record<string, unknown>;
  updatedAt?: unknown;
}

export interface NavigationItem {
  label: string;
  labelBn?: string;
  path: string;
}

export interface NavigationMenu {
  id: string;
  location: 'header' | 'footer_quick' | 'footer_service';
  items: NavigationItem[];
  updatedAt?: unknown;
}

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  body: string;
  items?: Array<{ question: string; answer: string }>;
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: unknown;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  category: string;
  tags?: string[];
  author: string;
  published: boolean;
  publishedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Testimonial {
  id: string;
  name: string;
  location?: string;
  quote: string;
  productName?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  audience: 'admin' | 'customer';
  targetUserId?: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  target: string;
  details?: string;
  createdAt?: unknown;
}

export interface ThemeSettings {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  borderRadius: number;
  logoLightUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  headerStyle: 'clean' | 'editorial';
  footerStyle: 'forest' | 'cream';
  productCardStyle: 'editorial' | 'compact';
  mobileProductColumns?: 1 | 2;
}

export interface PublicBusinessSettings {
  storeName: string;
  storeNameBn: string;
  ownerName: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  businessHours: string;
  facebookUrl: string;
  instagramUrl?: string;
  currencyCode: string;
  currencySymbol: string;
  taxPercent: number;
  invoiceFooter: string;
  footerDescription: string;
  copyrightText: string;
  showWhatsAppFloat: boolean;
}

export interface PaymentPublicSettings {
  codEnabled: boolean;
  codInstructions: string;
  bkashEnabled: boolean;
  bkashMode: 'sandbox' | 'production';
  bkashInstructions: string;
  nagadEnabled: boolean;
  nagadMode: 'sandbox' | 'production';
  nagadInstructions: string;
  sslcommerzEnabled: boolean;
  sslcommerzMode: 'sandbox' | 'production';
  sslcommerzInstructions: string;
}

export interface AnnouncementSettings {
  enabled: boolean;
  text: string;
  link?: string;
}
