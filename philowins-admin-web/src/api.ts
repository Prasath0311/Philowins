function normalizeAdminApiUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) return 'https://philowins.onrender.com/api/v1';
  if (/\/api\/v1$/i.test(clean)) return clean;
  return `${clean}/api/v1`;
}

function resolveAdminApiUrl(): string {
  const configured = normalizeAdminApiUrl(
    (import.meta.env.VITE_API_URL as string | undefined) || 'https://philowins.onrender.com/api/v1'
  );
  if (typeof window !== 'undefined' && window.location?.hostname) {
    try {
      const parsed = new URL(configured);
      const browserHost = window.location.hostname;
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        browserHost !== parsed.hostname
      ) {
        return `${parsed.protocol}//${browserHost}:${parsed.port || '5000'}${parsed.pathname}`;
      }
    } catch {
      // Keep configured URL
    }
  }
  return configured;
}

const API_URL = resolveAdminApiUrl();
const TOKEN_KEY = 'philowins_admin_token';
const USER_KEY = 'philowins_admin_user';

export type AdminModuleKey =
  | 'dashboard'
  | 'sellers'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'payments'
  | 'earnings'
  | 'settlements'
  | 'returns'
  | 'promotions'
  | 'reports'
  | 'users'
  | 'notifications'
  | 'settings'
  | 'activity_logs';

export interface AdminUser {
  role: 'admin';
  email: string;
  mobile: string;
  userName?: string;
}

export interface AdminSellerOption {
  id: number;
  email: string;
  userName: string;
  activeStatus: string;
  businessName: string | null;
}

export interface PageMeta {
  pageIndex: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
}

export interface SystemStatus {
  timestamp: string;
  allUp: boolean;
  services: Record<string, { name: string; status: string }>;
}

export interface PlatformRules {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  currency: string;
  deliveryFeeFlat: number;
  freeDeliveryThreshold: number;
  commissionPercent: number;
  minPayoutThreshold: number;
  settlementCycleDays: number;
  returnWindowDays: number;
  sellerOnboardingMode: 'otp_auto_activate' | 'review_required';
  productPublishingMode: 'auto_publish' | 'review_required';
  maintenanceNotice: string;
  adminProfile: {
    displayName: string;
    title: string;
    department: string;
    phone: string;
    updatedAt: string | null;
  };
}

export interface AdminSettingsResponse {
  rules: PlatformRules;
  serviceHealth: {
    allOperational: boolean;
    checkedAt: string;
    services: Array<{ name: string; status: string }>;
  };
}

export interface CapabilityModule {
  key: string;
  label: string;
  status: 'live' | 'partial' | 'read_only' | 'blocked';
  note: string;
}

export interface AdminCapabilities {
  databaseSchemaPreserved: boolean;
  modules: CapabilityModule[];
}

export interface AdminDashboard {
  period: 'daily' | 'weekly' | 'monthly';
  fromDate: string | null;
  toDate: string | null;
  commissionPercent?: number;
  kpis: {
    confirmedPaidSales: number;
    confirmedPaidItemSales: number;
    legacyActiveSales: number;
    pendingPaymentValue: number;
    totalOrders: number;
    paidOrders: number;
    legacyActiveOrders: number;
    pendingOrders: number;
    fullyPackedPaidOrders: number;
    awaitingPackPaidOrders: number;
    multiSellerOrders: number;
    totalCustomers: number;
    activeCustomers: number;
    totalSellers: number;
    activeSellers: number;
    inactiveSellers: number;
    totalReviews: number;
    activeCartLines: number;
    activeCartUnits: number;
    totalProducts: number;
    activeProducts: number;
    inactiveProducts: number;
    outOfStockProducts: number;
    lowStockProducts: number;
    pendingSellerApprovals: number | null;
    pendingProductApprovals: number | null;
    rejectedProductApprovals?: number | null;
    totalPlatformCommission: number | null;
    pendingSellerPayouts: number | null;
  };
  segmentStats: Record<
    'womens' | 'mens' | 'girls' | 'boys' | 'electronics',
    { total: number; active: number; inactive: number; outOfStock: number; lowStock: number }
  >;
  ordersByStatus: Array<{ status: string; count: number; tone: string }>;
  salesTrend: Array<{
    bucket: string;
    totalOrders: number;
    paidOrders: number;
    legacyActiveOrders: number;
    pendingOrders: number;
    paidSales: number;
    legacyActiveSales: number;
    pendingSales: number;
  }>;
  sellerPerformance: Array<{
    id: number;
    userName: string;
    email: string;
    mobile: string;
    activeStatus: string;
    hasProfilePhoto?: boolean;
    profilePhotoUrl?: string | null;
    activeProducts: number;
    totalProducts: number;
    orders: number;
    paidOrders: number;
    paidUnits: number;
    paidGrossSales: number;
    legacyActiveGrossSales: number;
    pendingGrossSales: number;
  }>;
  topProducts: Array<{
    categoryId: string;
    productTitle: string;
    ownerEmail: string;
    orderCount: number;
    unitsSold: number;
    grossSales: number;
    paidSales: number;
    imageUrl: string | null;
  }>;
  recentActivities: Array<{
    id: string;
    kind: string;
    title: string;
    subtitle: string;
    timestamp: string;
    status: string;
  }>;
}

export type SellerApprovalStatus =
  | 'NOT_SUBMITTED'
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | string;

export interface BusinessRegistrationRecord {
  businessRegistrationId: number;
  businessName: string;
  businessRegistrationAddress: string;
  officeAddress: string;
  businessType: string;
  businessRegistrationNumber: string;
  gstin: string | null;
  businessPAN: string;
  yearOfEstablishment: string;
  businessCategory: string;
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  createdDate: string | null;
  sellerEmail: string;
  approvalStatus: SellerApprovalStatus;
  rejectionReason: string | null;
  reviewedDate: string | null;
}

export interface AdminSellerRow {
  id: number;
  userName: string;
  email: string;
  mobile: string;
  registrationDate: string;
  activeStatus: string;
  businessRegistrationId?: number | null;
  businessName: string | null;
  businessType?: string | null;
  businessCategory?: string | null;
  businessPAN?: string | null;
  gstin?: string | null;
  bankName?: string | null;
  approvalStatus?: SellerApprovalStatus;
  rejectionReason?: string | null;
  businessSubmittedAt?: string | null;
  reviewedDate?: string | null;
  hasProfilePhoto?: boolean;
  profilePhotoUrl?: string | null;
  profilePhotoUpdatedAt?: string | null;
  profilePhotoFileName?: string | null;
  profilePhotoContentType?: string | null;
  products: {
    total: number;
    active: number;
    inactive: number;
    outOfStock: number;
    lowStock: number;
    bySegment: Record<'womens' | 'mens' | 'girls' | 'boys' | 'electronics', number>;
  };
  orders: {
    totalOrders: number;
    paidOrders: number;
    legacyActiveOrders: number;
    pendingOrders: number;
    paidUnits: number;
    paidGrossSales: number;
    legacyActiveGrossSales: number;
    pendingGrossSales: number;
    packedLines: number;
    notPackedLines: number;
    lastOrderDate: string | null;
  };
  netEarnings: number | null;
}

export interface AdminSellerDetail {
  seller: {
    id: number;
    userName: string;
    email: string;
    mobile: string;
    registrationDate: string;
    activeStatus: string;
    hasProfilePhoto?: boolean;
    profilePhotoUrl?: string | null;
    profilePhotoUpdatedAt?: string | null;
    profilePhotoFileName?: string | null;
    profilePhotoContentType?: string | null;
  };
  profilePhoto?: {
    hasProfilePhoto: boolean;
    profilePhotoUrl: string | null;
    updatedAt: string | null;
    fileName: string | null;
    contentType: string | null;
    tableSupported: boolean;
  };
  products: AdminSellerRow['products'];
  orders: AdminSellerRow['orders'];
  earnings: {
    monthly: Array<{
      month: string;
      ordersCount: number;
      units: number;
      paidGrossSales: number;
      legacyActiveSales: number;
      pendingSales: number;
    }>;
    byPaymentMode: Array<{
      paymentMode: string;
      paymentStatus: string;
      ordersCount: number;
      amount: number;
    }>;
    commissionPolicyConfigured: boolean;
    commissionPercent?: number;
    commissionAmount?: number | null;
    netEarnings: number | null;
    pendingSettlements: number | null;
    completedPayouts: number | null;
  };
  extendedProfileSupported: boolean;
  approvalStatus?: SellerApprovalStatus;
  rejectionReason?: string | null;
  reviewedDate?: string | null;
  businessRegistration?: BusinessRegistrationRecord | null;
  missingFieldsNote: string;
}

export interface SellerDashboardLegacy {
  date: string;
  kpis: {
    totalSales: number;
    totalOrders: number;
    dailySales: number;
    dailyOrders: number;
    pendingOrders: number;
    notPackedOrders: number;
    todayProductsSold: number;
  };
  activeProducts: Record<'womens' | 'mens' | 'femaleKids' | 'maleKids' | 'electronics' | 'total', number>;
  orderStatusChart: Array<{ status: string; count: number }>;
}

export type ProductSegment = 'all' | 'womens' | 'mens' | 'girls' | 'boys' | 'electronics';
export type OrderFilter = 'all_paid' | 'confirmed' | 'pending' | 'not_packed' | 'packed';

export interface AdminProduct {
  segment: string;
  categoryId: string;
  productId: string;
  productName: string;
  brandName: string;
  categoryName: string;
  categoryType: string;
  color: string;
  size: string;
  price: number;
  mrpPrice: number;
  discount: number;
  finalPrice: number;
  totalStock: number;
  isAvailable: string;
  isActive: string;
  approvalStatus?: 'Pending' | 'Approved' | 'Rejected' | 'Suspended' | string;
  submissionType?: string;
  rejectionReason?: string | null;
  submittedDate?: string | null;
  reviewedBy?: string | null;
  reviewedDate?: string | null;
  approvalTableSupported?: boolean;
  dateAdded: string;
  ownerEmail: string;
  ownerName?: string;
  rating: number;
  reviewCount: number;
  imageUrl: string;
}

export interface AdminProductDetail extends AdminProduct {
  description: string;
  material: string;
  pattern: string;
  style: string;
  gender: string;
  fitType: string;
  sleeveType: string;
  neckStyle: string;
  manufacturer: string;
  packer: string;
  itemWeight: string;
  modelNumber: string;
  modelName: string;
  warrantyDescription: string;
  imageSlots: Array<{ slot: number; imageUrl: string }>;
}

export interface AdminRatingRow {
  id: number;
  productId: string;
  ratingValue: number;
  createdDate: string;
  reviewMessage: string;
  reviewerEmail: string;
  reviewerCount: string;
}

export interface AdminCategoriesOverview {
  segmentSummary: Array<{
    segment: string;
    configuredTaxonomyCount: number;
    distinctProductCategories: number;
    totalSkus: number;
    activeSkus: number;
    totalStock: number;
  }>;
  skuGroups: Array<{
    segment: string;
    categoryName: string;
    productName: string;
    productType: string;
    totalSkus: number;
    activeSkus: number;
    inactiveSkus: number;
    outOfStockSkus: number;
    totalStock: number;
  }>;
  taxonomyBySegment: Record<string, Array<{ id: number; name: string; code: string }>>;
  attributeTables: Array<{ name: string; count: number }>;
  writeSupported: boolean;
  writeNote: string;
}

export interface AdminOrderHeader {
  orderId: string;
  createdOn: string;
  paymentStatus: string;
  paymentMode: string;
  message: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryCity: string;
  deliveryState: string;
  deliveryPincode: string;
  itemsSubtotal: number;
  deliveryCharges: number;
  orderTotal: number;
  lineCount: number;
  totalQty: number;
  sellerCount: number;
  isMultiSeller: boolean;
  sellers: Array<{
    sellerEmail: string;
    lineCount: number;
    grossAmount: number;
    packedCount: number;
    notPackedCount: number;
  }>;
  packingSummary: 'Packed' | 'Partially Packed' | 'Not Packed';
  packedLines: number;
  notPackedLines: number;
}

export interface OrderLine {
  id: number;
  createdOn: string;
  orderId: string;
  productTitle: string;
  categoryId?: string;
  size: string;
  color?: string;
  quantity: number;
  amount: number;
  ownerEmail?: string;
  paymentMode: string;
  paymentStatus: string;
  packingStatus: string;
  packingDate?: string | null;
  orderVerification?: string | null;
  orderSendDate?: string | null;
  imageUrl?: string | null;
}

export interface AdminOrderDetail {
  orderId: string;
  createdOn: string;
  paymentMode: string;
  paymentStatus: string;
  message: string;
  customer: { name: string; accountName: string; email: string; phone: string };
  deliveryAddress: {
    name: string;
    houseNo: string;
    city: string;
    district: string;
    state: string;
    country: string;
    pincode: string;
  };
  itemsSubtotal: number;
  deliveryCharges: number;
  orderTotal: number;
  lineCount: number;
  packingSummary: string;
  sellerCount: number;
  isMultiSeller: boolean;
  sellerGroups: Array<{
    sellerEmail: string;
    sellerName: string;
    subtotal: number;
    packedCount: number;
    items: OrderLine[];
  }>;
}

export interface AdminCustomerRow {
  id: number;
  name: string;
  email: string;
  mobile: string;
  createdAt: string;
  isActive: string;
  otpVerified: string;
  city: string;
  state: string;
  savedAddresses: number;
  totalOrders: number;
  paidOrders: number;
  legacyActiveOrders: number;
  pendingOrders: number;
  paidSpend: number;
  completedSpend: number;
  lastOrderDate: string | null;
}

export interface AdminCustomerDetail {
  customer: {
    id: number | null;
    email: string;
    mobile: string;
    createdAt: string;
    isActive: string;
    otpVerified: string;
    name: string;
  };
  summary: {
    totalOrders: number;
    paidOrders: number;
    paidSpend: number;
    completedSpend: number;
    addressCount: number;
  };
  addresses: Array<{
    id: number;
    name: string;
    houseNo: string;
    street: string;
    village: string;
    city: string;
    district: string;
    state: string;
    country: string;
    pincode: string;
    phone1: string;
    isDefault: boolean;
  }>;
  orders: Array<{
    orderId: string;
    createdOn: string;
    paymentMode: string;
    paymentStatus: string;
    packingStatus: string;
    orderTotal: number;
    itemCount: number;
    items: Array<{
      categoryId: string;
      productTitle: string;
      size: string;
      color: string;
      quantity: number;
      amount: number;
      ownerEmail: string;
    }>;
  }>;
}

export interface AdminPaymentTxn {
  orderId: string;
  createdOn: string;
  paymentStatus: string;
  paymentMode: string;
  message: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  itemsSubtotal: number;
  deliveryCharges: number;
  orderTotal: number;
  lineCount: number;
  sellers: string[];
}

export interface AdminEarningsData {
  fromDate: string | null;
  toDate: string | null;
  commissionPercent?: number;
  commissionPolicyConfigured: boolean;
  settlementSupported: boolean;
  policyNote: string;
  totals: {
    paidGrossSales: number;
    legacyActiveGrossSales: number;
    pendingGrossSales: number;
    paidOrders: number;
    paidUnits: number;
    estimatedCommission?: number | null;
    estimatedNetPayable?: number | null;
  };
  sellers: Array<{
    sellerEmail: string;
    userName: string;
    activeStatus: string;
    totalOrders: number;
    paidOrders: number;
    legacyActiveOrders: number;
    pendingOrders: number;
    paidUnits: number;
    paidGrossSales: number;
    legacyActiveGrossSales: number;
    pendingGrossSales: number;
    commissionRate: number | null;
    commissionAmount: number | null;
    deductions: number | null;
    netPayable: number | null;
    paidOut: number | null;
  }>;
  monthly: Array<{
    month: string;
    sellerEmail: string;
    ordersCount: number;
    units: number;
    paidGrossSales: number;
    legacyActiveSales: number;
    pendingSales: number;
  }>;
  byPaymentMode: Array<{
    paymentMode: string;
    paymentStatus: string;
    ordersCount: number;
    amount: number;
  }>;
}

export interface AdminPromotionsData {
  heroSlides: Array<{ id: string; title: string; subtitle: string; ctaLabel: string; targetSegment: string; backgroundColor: string }>;
  promoStrips: Array<{ id: string; title: string; highlight: string; ctaLabel: string; targetSegment: string }>;
  quickCategories: Array<{ id: string; label: string }>;
  trustBadges: Array<{ id: string; title: string; subtitle: string }>;
  discountedProducts: Array<{
    segment: string;
    categoryId: string;
    productName: string;
    brandName: string;
    categoryName: string;
    ownerEmail: string;
    price: number;
    discount: number;
    finalPrice: number;
    totalStock: number;
    imageUrl: string;
  }>;
  cmsSupported: boolean;
  couponsSupported: boolean;
  missingTablesNote: string;
}

export interface AdminReportData {
  type: string;
  groupBy: string;
  fromDate: string | null;
  toDate: string | null;
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, unknown>>;
  csv: string;
}

export interface AdminNotificationsData {
  unreadSupported: boolean;
  persistentTableNote: string;
  summary: {
    totalAlerts: number;
    lowStockCount: number;
    inactiveSellers: number;
    unverifiedCustomers: number;
    pendingSellerApprovals?: number;
    pendingProductApprovals?: number;
  };
  alerts: Array<{
    id: string;
    category: string;
    severity: 'good' | 'warn' | 'bad' | 'info';
    title: string;
    detail: string;
    targetModule: AdminModuleKey;
  }>;
}

export interface AdminUsersData {
  currentOperator: {
    email: string;
    displayName: string;
    title: string;
    department: string;
    phone: string;
    updatedAt: string | null;
    role: string;
    status: string;
  };
  rbacSupportedInDb: boolean;
  roles: Array<{ key: string; name: string; activeToday: boolean; permissions: string }>;
  note: string;
}

export interface AdminLogsData extends PageMeta {
  type: string;
  items: Array<{
    id: string;
    type: string;
    actor: string;
    action: string;
    timestamp: string;
  }>;
}

export type RefundStatusFilter = 'PENDING' | 'REFUNDED' | 'ALL';
export interface RefundItem {
  orderId: string;
  customerPhone: string;
  reason: string;
  cancelledOn: string;
  refundStatus: 'PENDING' | 'REFUNDED';
  amountPaid: number | null;
  paymentMode: string | null;
  refundedAmount: number | null;
  refundedOn: string | null;
  refundedBy: string | null;
  refundReference: string | null;
}

export interface RefundQueue {
  status: RefundStatusFilter;
  pageIndex: number;
  pageSize: number;
  totalRecords: number;
  summary: { pendingCount: number; pendingAmount: number; refundedCount: number; refundedAmount: number };
  items: RefundItem[];
}

export const SESSION_STORAGE_KEYS = {
  token: TOKEN_KEY,
  user: USER_KEY,
} as const;

interface JwtClaims {
  role?: string;
  email?: string;
  exp?: number;
}

export function parseJwtClaims(token: string | null): JwtClaims | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const json = atob(base64 + pad);
    return JSON.parse(json) as JwtClaims;
  } catch {
    return null;
  }
}

export function isAdminTokenValid(token: string | null): boolean {
  const claims = parseJwtClaims(token);
  if (!claims || claims.role !== 'admin') return false;
  if (typeof claims.exp === 'number' && claims.exp * 1000 <= Date.now()) {
    return false;
  }
  return true;
}

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  user: (): AdminUser | null => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save: (token: string, user: AdminUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    clearApiGetCache();
  },
};

const CLIENT_GET_CACHE_TTL_MS = 20000;
const apiGetCache = new Map<string, { value: unknown; cachedAt: number }>();
const apiInFlightGets = new Map<string, Promise<unknown>>();

export function clearApiGetCache() {
  apiGetCache.clear();
  apiInFlightGets.clear();
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

const REQUEST_TIMEOUT_MS = 30000;
const GET_RETRY_DELAY_MS = 500;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

async function performRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = session.token();
  const method = String(init.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 2 : 1;

  let res: Response | null = null;
  let lastNetworkErr: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      res = await fetchWithTimeout(
        `${API_URL}${path}`,
        {
          ...init,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.headers || {}),
          },
        },
        REQUEST_TIMEOUT_MS
      );
      if (attempt < maxAttempts && res.status >= 502 && res.status <= 504) {
        await new Promise((r) => setTimeout(r, GET_RETRY_DELAY_MS));
        continue;
      }
      break;
    } catch (err) {
      lastNetworkErr = err;
      const abortedByCaller = Boolean(init.signal?.aborted);
      if (abortedByCaller || attempt >= maxAttempts) {
        const isTimeout =
          err instanceof Error && err.name === 'AbortError' && !abortedByCaller;
        if (isTimeout) {
          throw new Error(
            `Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s while waiting for ${API_URL}. Server may be busy; please try again.`
          );
        }
        throw new Error(`Could not reach ${API_URL}. Make sure philowins-backend is running.`);
      }
      await new Promise((r) => setTimeout(r, GET_RETRY_DELAY_MS));
    }
  }

  if (!res) {
    throw lastNetworkErr instanceof Error
      ? lastNetworkErr
      : new Error(`Could not reach ${API_URL}. Make sure philowins-backend is running.`);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    const details = Array.isArray(body?.error?.details)
      ? '\n' + body.error.details.map((d: { path?: string; message?: string }) => d.message || '').filter(Boolean).join('\n')
      : '';
    throw new Error((body?.error?.message || `Request failed (${res.status})`) + details);
  }
  return body.data as T;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = String(init.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    const data = await performRequest<T>(path, init);
    clearApiGetCache();
    return data;
  }

  const cacheKey = `${session.token() || 'anon'}:${path}`;
  const cached = apiGetCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CLIENT_GET_CACHE_TTL_MS) {
    return cached.value as T;
  }

  const inFlight = apiInFlightGets.get(cacheKey);
  if (inFlight) {
    return inFlight as Promise<T>;
  }

  const reqPromise = performRequest<T>(path, init)
    .then((data) => {
      apiGetCache.set(cacheKey, { value: data, cachedAt: Date.now() });
      return data;
    })
    .finally(() => {
      apiInFlightGets.delete(cacheKey);
    });

  apiInFlightGets.set(cacheKey, reqPromise);
  return reqPromise;
}

const q = (params: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') s.set(k, String(v));
  }
  const out = s.toString();
  return out ? `?${out}` : '';
};

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: AdminUser }>('/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<{ user: AdminUser }>('/auth/me'),
  system: () => request<SystemStatus>('/admin/system'),
  capabilities: () => request<AdminCapabilities>('/admin/capabilities'),
  settings: () => request<AdminSettingsResponse>('/admin/settings'),
  updateSettings: (patch: Partial<Omit<PlatformRules, 'adminProfile' | 'currency'>>) =>
    request<{ updated: boolean; rules: PlatformRules }>('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  updateProfile: (patch: Partial<Omit<PlatformRules['adminProfile'], 'updatedAt'>>) =>
    request<{ updated: boolean; profile: PlatformRules['adminProfile'] }>('/admin/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  dashboard: (params: { period?: string; fromDate?: string; toDate?: string } = {}) =>
    request<AdminDashboard>(`/admin/dashboard${q(params)}`),

  sellerOptions: () => request<{ items: AdminSellerOption[] }>('/admin/seller-options'),

  sellers: (params: { status?: string; search?: string; sortBy?: string; pageIndex?: number; pageSize?: number } = {}) =>
    request<
      PageMeta & {
        summary: {
          total: number;
          active: number;
          inactive: number;
          pendingApprovals: number | null;
          approvedCount?: number | null;
          rejectedCount?: number | null;
          notSubmittedCount?: number | null;
          suspendedCount?: number | null;
          businessTableSupported?: boolean;
        };
        items: AdminSellerRow[];
      }
    >(`/admin/sellers${q(params)}`),
  sellerDetail: (email: string) => request<AdminSellerDetail>(`/admin/sellers/${encodeURIComponent(email)}`),
  sellerUpdateStatus: (email: string, activeStatus: 'ACTIVE' | 'INACTIVE') =>
    request<{ email: string; activeStatus: string; updated: boolean; effect: string }>(
      `/admin/sellers/${encodeURIComponent(email)}/status`,
      { method: 'PATCH', body: JSON.stringify({ activeStatus }) }
    ),
  sellerApproveKyc: (email: string) =>
    request<{
      email: string;
      approvalStatus: SellerApprovalStatus;
      rejectionReason: string | null;
      reviewedDate: string | null;
      businessRegistration: BusinessRegistrationRecord | null;
      updated: boolean;
      effect: string;
    }>(`/admin/sellers/${encodeURIComponent(email)}/approve-kyc`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  sellerRejectKyc: (email: string, rejectionReason: string) =>
    request<{
      email: string;
      approvalStatus: SellerApprovalStatus;
      rejectionReason: string | null;
      reviewedDate: string | null;
      businessRegistration: BusinessRegistrationRecord | null;
      updated: boolean;
      effect: string;
    }>(`/admin/sellers/${encodeURIComponent(email)}/reject-kyc`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    }),
  sellerUpdateApproval: (
    email: string,
    approvalStatus: 'Approved' | 'Rejected' | 'Pending' | 'Suspended',
    rejectionReason?: string | null
  ) =>
    request<{
      email: string;
      approvalStatus: SellerApprovalStatus;
      rejectionReason: string | null;
      reviewedDate: string | null;
      businessRegistration: BusinessRegistrationRecord | null;
      updated: boolean;
      effect: string;
    }>(`/admin/sellers/${encodeURIComponent(email)}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus, rejectionReason: rejectionReason ?? null }),
    }),
  sellerDashboard: (email: string, date?: string) =>
    request<SellerDashboardLegacy>(`/admin/sellers/${encodeURIComponent(email)}/dashboard${q({ date })}`),
  sellerProducts: (
    email: string,
    segment: ProductSegment,
    pageIndex: number,
    pageSize = 20,
    status = 'all',
    approvalStatus: 'all' | 'pending' | 'approved' | 'rejected' | 'suspended' = 'all'
  ) =>
    request<
      PageMeta & {
        approvalStatus?: string;
        approvalTableSupported?: boolean;
        approvalSummary?: {
          pending: number;
          approved: number;
          rejected: number;
          suspended: number;
        };
        items: AdminProduct[];
      }
    >(
      `/admin/sellers/${encodeURIComponent(email)}/products${q({ segment, status, approvalStatus, pageIndex, pageSize })}`
    ),
  sellerOrders: (email: string, filter: OrderFilter, pageIndex: number, pageSize = 20) =>
    request<PageMeta & { items: OrderLine[] }>(
      `/admin/sellers/${encodeURIComponent(email)}/orders${q({ filter, pageIndex, pageSize })}`
    ),

  products: (params: {
    segment?: ProductSegment;
    status?: string;
    approvalStatus?: 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';
    stockStatus?: string;
    ownerEmail?: string;
    search?: string;
    sortBy?: string;
    pageIndex?: number;
    pageSize?: number;
  } = {}) =>
    request<
      PageMeta & {
        approvalStatus?: string;
        approvalTableSupported?: boolean;
        approvalSummary?: {
          pending: number;
          approvedTracked: number;
          rejected: number;
          suspended: number;
        };
        segmentCounts: Record<string, number>;
        items: AdminProduct[];
      }
    >(`/admin/products${q(params)}`),
  productDetail: (categoryId: string) => request<AdminProductDetail>(`/admin/products/${encodeURIComponent(categoryId)}`),
  productUpdateStatus: (categoryId: string, isActive: 'Yes' | 'No') =>
    request<{ categoryId: string; segment: string; isActive: string; updated: boolean }>(
      `/admin/products/${encodeURIComponent(categoryId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ isActive }) }
    ),
  productApprove: (categoryId: string) =>
    request<{
      categoryId: string;
      segment: string;
      isActive: string;
      approvalStatus: string;
      rejectionReason: string | null;
      reviewedBy: string | null;
      reviewedDate: string | null;
      updated: boolean;
      effect: string;
    }>(`/admin/products/${encodeURIComponent(categoryId)}/approve`, { method: 'POST', body: JSON.stringify({}) }),
  productReject: (categoryId: string, rejectionReason: string) =>
    request<{
      categoryId: string;
      segment: string;
      isActive: string;
      approvalStatus: string;
      rejectionReason: string | null;
      reviewedBy: string | null;
      reviewedDate: string | null;
      updated: boolean;
      effect: string;
    }>(`/admin/products/${encodeURIComponent(categoryId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    }),
  productUpdateApproval: (
    categoryId: string,
    approvalStatus: 'Approved' | 'Rejected' | 'Pending' | 'Suspended',
    rejectionReason?: string | null
  ) =>
    request<{
      categoryId: string;
      segment: string;
      isActive: string;
      approvalStatus: string;
      rejectionReason: string | null;
      reviewedBy: string | null;
      reviewedDate: string | null;
      updated: boolean;
      effect: string;
    }>(`/admin/products/${encodeURIComponent(categoryId)}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus, rejectionReason: rejectionReason ?? null }),
    }),
  ratings: (params: { productId?: string; minRating?: number; search?: string; pageIndex?: number; pageSize?: number } = {}) =>
    request<PageMeta & { items: AdminRatingRow[] }>(`/admin/ratings${q(params)}`),

  categories: () => request<AdminCategoriesOverview>('/admin/categories'),

  orders: (params: {
    status?: string;
    paymentMode?: string;
    sellerEmail?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    sortBy?: string;
    pageIndex?: number;
    pageSize?: number;
  } = {}) => request<PageMeta & { items: AdminOrderHeader[] }>(`/admin/orders${q(params)}`),
  orderDetail: (orderId: string) => request<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(orderId)}`),

  customers: (params: { status?: string; search?: string; sortBy?: string; pageIndex?: number; pageSize?: number } = {}) =>
    request<PageMeta & { summary: { total: number; active: number; inactive: number }; items: AdminCustomerRow[] }>(
      `/admin/customers${q(params)}`
    ),
  customerDetail: (mobile: string) => request<AdminCustomerDetail>(`/admin/customers/${encodeURIComponent(mobile)}`),

  payments: (params: {
    paymentStatus?: string;
    paymentMode?: string;
    sellerEmail?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    pageIndex?: number;
    pageSize?: number;
  } = {}) =>
    request<
      PageMeta & {
        summary: {
          totalTransactions: number;
          paidCount: number;
          paidAmount: number;
          legacyActiveCount: number;
          legacyActiveAmount: number;
          pendingCount: number;
          pendingAmount: number;
        };
        items: AdminPaymentTxn[];
      }
    >(`/admin/payments${q(params)}`),

  earnings: (params: { fromDate?: string; toDate?: string; sellerEmail?: string } = {}) =>
    request<AdminEarningsData>(`/admin/earnings${q(params)}`),
  promotions: () => request<AdminPromotionsData>('/admin/promotions'),
  reports: (params: { type?: string; groupBy?: string; fromDate?: string; toDate?: string } = {}) =>
    request<AdminReportData>(`/admin/reports${q(params)}`),
  notifications: () => request<AdminNotificationsData>('/admin/notifications'),
  adminUsers: () => request<AdminUsersData>('/admin/users'),
  activityLogs: (params: { type?: string; pageIndex?: number; pageSize?: number } = {}) =>
    request<AdminLogsData>(`/admin/activity-logs${q(params)}`),

  refunds: (status: RefundStatusFilter, pageIndex: number) =>
    request<RefundQueue>(`/admin/refunds${q({ status, pageIndex, pageSize: 20 })}`),
  markRefunded: (orderId: string, reference: string, amount: number) =>
    request<{ orderId: string; status: 'REFUNDED'; changed: boolean }>(
      `/admin/refunds/${encodeURIComponent(orderId)}/mark-refunded`,
      { method: 'POST', body: JSON.stringify({ reference, amount }) }
    ),
  settlements: () => request<unknown>('/admin/settlements'),
};
