const env = require('../config/env');
const { checkDatabasesHealth } = require('../config/database');
const { platformRulesStore } = require('../config/platformRules');
const {
  HOME_HERO_SLIDES,
  HOME_PROMO_STRIPS,
  QUICK_CATEGORIES,
  TRUST_BADGES,
} = require('../config/homePromotions');
const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const { resolveSegmentByCategoryId, resolveSegmentByName } = require('../utils/categoryPrefix');
const { buildProductImagePath, buildSellerProfilePhotoPath } = require('../utils/imageMime');
const { formatPaymentDisplayStatus } = require('../utils/paymentDisplay');
const { normalizeApprovalStatus, normalizeBusinessRegistration, resolveSellerApprovalState } = require('../utils/sellerBusiness');
const { resolveProductApprovalState, canActivateProductForApprovalState } = require('../utils/productApproval');
const adminRepository = require('../repositories/admin.repository');
const { productsService } = require('./products.service');
const { normalizeOrderRow } = require('./orders.service');

const SEGMENT_LIST = ['womens', 'mens', 'girls', 'boys', 'electronics'];

function parseTimestamp(dateStr) {
  if (!dateStr) return 0;
  if (dateStr instanceof Date) return dateStr.getTime();
  const raw = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) {
    const parsed = Date.parse(raw.replace(/\s+/, 'T'));
    if (Number.isFinite(parsed)) return parsed;
  }
  const normalized = raw.replace(/\s+/g, ' ').replace(/(\d)(AM|PM)\b/i, '$1 $2');
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toNum(v) {
  const n = Number.parseFloat(String(v ?? '0'));
  return Number.isFinite(n) ? n : 0;
}

function toInt(v) {
  const n = Number.parseInt(String(v ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
}

function buildSellerResolver(sellers = []) {
  const byEmail = new Map();
  for (const s of sellers) {
    const key = String(s.Emailid || '').trim().toLowerCase();
    if (key && !byEmail.has(key)) byEmail.set(key, s);
  }
  return function resolveCanonicalEmail(rawOwner) {
    const norm = String(rawOwner || '').trim().toLowerCase();
    if (!norm) return '';
    if (byEmail.has(norm)) return norm;
    if (norm.length === 25) {
      const prefixMatches = Array.from(byEmail.keys()).filter((email) => email.startsWith(norm));
      if (prefixMatches.length === 1) return prefixMatches[0];
    }
    return norm;
  };
}

function emptySellerProductBucket() {
  return {
    total: 0,
    active: 0,
    inactive: 0,
    outOfStock: 0,
    lowStock: 0,
    bySegment: { womens: 0, mens: 0, girls: 0, boys: 0, electronics: 0 },
  };
}

function emptySellerOrderBucket() {
  return {
    totalOrders: 0,
    paidOrders: 0,
    legacyActiveOrders: 0,
    pendingOrders: 0,
    paidUnits: 0,
    paidGrossSales: 0,
    legacyActiveGrossSales: 0,
    pendingGrossSales: 0,
    packedLines: 0,
    notPackedLines: 0,
    lastOrderDate: null,
  };
}

function normalizeAdminProductRow(row, segment, ratingSummary = null) {
  const isElec = segment === 'electronics';
  const explicitStock = Number.parseInt(String(row.ComputedTotalStock ?? row.TotalStock ?? ''), 10);
  const summedSizeStock = isElec
    ? 0
    : toInt(row.StockQuantityForXSMALL) +
      toInt(row.StockQuantityForSMALL) +
      toInt(row.StockQuantityForMEDIUM) +
      toInt(row.StockQuantityForLARGE) +
      toInt(row.StockQuantityForXTRALARGE) +
      toInt(row.StockQuantityFor2EXTRALARGE) +
      toInt(row.StockQuantityFor3EXTRALARGE) +
      toInt(row.StockQuantityFor4EXTRALARGE);
  const totalStock = Number.isFinite(explicitStock) ? explicitStock : summedSizeStock;
  const price = toNum(row.Price ?? row.MRPPrice);
  const finalPrice = toNum(row.FinalPrice);
  const discount = toNum(row.Discount);

  return {
    segment,
    categoryId: row.CategoryID,
    productId: row.ProductID || row.CategoryID || '',
    productName: row.ProductName || '',
    brandName: row.BrandName || '',
    categoryName: row.CategoryName || row.CategotyType || '',
    categoryType: row.CategotyType || row.CategoryName || '',
    productList: row.ProductList || '',
    productType: row.ProductType || '',
    color: row.Color || '',
    size: row.Size || '',
    price,
    mrpPrice: toNum(row.MRPPrice ?? row.Price),
    discount,
    finalPrice,
    totalStock,
    isAvailable: row.IsAvailable ?? '',
    isActive: row.IsActive ?? '',
    dateAdded: row.DateAdded || row.CreatedDate || '',
    ownerEmail: String(row.OwnerEmailId || row.OwnerEmailID || '').trim(),
    rating: ratingSummary?.avgRating ?? 0,
    reviewCount: ratingSummary?.reviewCount ?? 0,
    imageUrl: buildProductImagePath(row.CategoryID, 1),
  };
}

function toCsvValue(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function buildCsvText(columns, rows) {
  const header = columns.map((c) => toCsvValue(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => toCsvValue(row[c.key])).join(',')).join('\r\n');
  return body ? `${header}\r\n${body}` : header;
}

const FRIENDLY_ATTR_NAMES = {
  Color: 'Colors',
  Materials: 'Materials & Fabrics',
  FitType: 'Fit Types',
  Length: 'Lengths',
  Neckstyle: 'Neck Styles',
  Pattern: 'Patterns',
  SleeveType: 'Sleeve Styles',
  Style: 'Apparel Styles',
  Closuretype: 'Closure Types',
  SearchKeywords: 'Search Keywords',
  SearchSynonyms: 'Search Synonyms',
};

function createAdminService({
  repo = adminRepository,
  prodService = productsService,
  checkHealth = checkDatabasesHealth,
  rulesStore = platformRulesStore,
} = {}) {
  const ADMIN_CACHE_TTL_MS = 45000;
  const ADMIN_RAW_TTL_MS = 90000;
  const adminCache = new Map();
  const adminInFlight = new Map();

  const getProductAggregatesCached = () =>
    cached('raw:prodAggs', () => repo.getProductAggregatesByOwner(), ADMIN_RAW_TTL_MS);
  const getOrderAggregatesCached = ({ fromDate = null, toDate = null } = {}) => {
    if (!fromDate && !toDate) {
      return cached('raw:orderAggs:all', () => repo.getOrderAggregatesByOwner({}), ADMIN_RAW_TTL_MS);
    }
    return cached(
      `raw:orderAggs:${fromDate || ''}:${toDate || ''}`,
      () => repo.getOrderAggregatesByOwner({ fromDate, toDate }),
      ADMIN_CACHE_TTL_MS
    );
  };
  const getCustomersOverviewCached = () =>
    cached('raw:customersOverview', () => repo.getCustomersOverviewData(), ADMIN_RAW_TTL_MS);
  const getRawDashboardDailyCached = () =>
    cached('raw:dash:daily', () => repo.getGlobalDashboardData({ period: 'daily' }), ADMIN_CACHE_TTL_MS);

  const cached = async (key, fn, ttlMs = ADMIN_CACHE_TTL_MS) => {
    const now = Date.now();
    const hit = adminCache.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.value;
    }
    if (adminInFlight.has(key)) {
      return adminInFlight.get(key);
    }
    const promise = (async () => {
      try {
        const value = await fn();
        adminCache.set(key, { value, expiresAt: Date.now() + ttlMs });
        return value;
      } finally {
        adminInFlight.delete(key);
      }
    })();
    adminInFlight.set(key, promise);
    return promise;
  };

  const clearAdminCache = () => {
    adminCache.clear();
  };

  const getAllSellersCached = () => cached('raw:allSellers', () => repo.getAllSellersRaw());

  const getBusinessRegistrationMap = () =>
    cached('raw:allBusinessRegs', async () => {
      if (typeof repo.getAllBusinessRegistrationsRaw !== 'function') {
        return { tableSupported: false, hasApprovalColumns: false, byEmail: new Map() };
      }
      const raw = await repo.getAllBusinessRegistrationsRaw();
      const byEmail = new Map();
      for (const row of raw.rows || []) {
        const key = String(row.SellerEmail || '').trim().toLowerCase();
        if (!key || byEmail.has(key)) continue;
        byEmail.set(key, normalizeBusinessRegistration(row, raw.hasApprovalColumns));
      }
      return {
        tableSupported: Boolean(raw.tableSupported),
        hasApprovalColumns: Boolean(raw.hasApprovalColumns),
        byEmail,
      };
    });

  const getProfilePhotoMap = () =>
    cached('raw:allSellerPhotos', async () => {
      if (typeof repo.getAllSellerProfilePhotosMetaRaw !== 'function') {
        return { tableSupported: false, byEmail: new Map() };
      }
      const raw = await repo.getAllSellerProfilePhotosMetaRaw();
      const byEmail = new Map();
      for (const row of raw.rows || []) {
        const key = String(row.SellerEmail || '').trim().toLowerCase();
        if (!key || byEmail.has(key)) continue;
        byEmail.set(key, {
          fileName: row.FileName || null,
          contentType: row.ContentType || null,
          updatedOn: row.UpdatedOn ? new Date(row.UpdatedOn).toISOString() : null,
          byteSize: Number(row.ByteSize || 0),
        });
      }
      return {
        tableSupported: Boolean(raw.tableSupported),
        byEmail,
      };
    });

  const getProductApprovalsMap = () =>
    cached('raw:allProductApprovals', async () => {
      if (typeof repo.getAllProductApprovalsRaw !== 'function') {
        return { tableSupported: false, byCategoryId: new Map(), rows: [] };
      }
      const raw = await repo.getAllProductApprovalsRaw();
      const byCategoryId = new Map();
      for (const row of raw.rows || []) {
        const key = String(row.CategoryID || '').trim().toUpperCase();
        if (!key || byCategoryId.has(key)) continue;
        byCategoryId.set(key, row);
      }
      return {
        tableSupported: Boolean(raw.tableSupported),
        byCategoryId,
        rows: raw.rows || [],
      };
    });

  const buildAdminSellerPhotoFields = (sellerId, photoMeta) => {
    const rawRecord =
      photoMeta && typeof photoMeta === 'object' && 'record' in photoMeta
        ? photoMeta.record
        : photoMeta || null;
    const hasProfilePhoto = Boolean(
      rawRecord && Number(rawRecord.byteSize ?? rawRecord.ByteSize ?? 1) > 0
    );
    const updatedRaw = rawRecord?.updatedOn ?? rawRecord?.UpdatedOn ?? null;
    const profilePhotoUpdatedAt = updatedRaw ? new Date(updatedRaw).toISOString() : null;
    const profilePhotoUrl =
      hasProfilePhoto && sellerId
        ? buildSellerProfilePhotoPath(sellerId, profilePhotoUpdatedAt)
        : null;
    return {
      hasProfilePhoto,
      profilePhotoUrl,
      profilePhotoUpdatedAt,
      profilePhotoFileName: hasProfilePhoto
        ? rawRecord?.fileName ?? rawRecord?.FileName ?? null
        : null,
      profilePhotoContentType: hasProfilePhoto
        ? rawRecord?.contentType ?? rawRecord?.ContentType ?? null
        : null,
    };
  };

  const summarizeOrderPacking = (packedLines, notPackedLines) => {
    if (packedLines > 0 && notPackedLines === 0) return 'Packed';
    if (packedLines > 0 && notPackedLines > 0) return 'Partially Packed';
    return 'Not Packed';
  };

  return {
    async getSystemStatus() {
      const databases = await checkHealth();
      const friendlyServices = {
        storefront: { name: 'Storefront & Catalog', status: databases.main?.status || 'up' },
        orders: { name: 'Cart & Orders Engine', status: databases.cart?.status || 'up' },
        electronics: { name: 'Electronics Store', status: databases.electronics?.status || 'up' },
        operations: { name: 'Platform Operations', status: databases.logger?.status || 'up' },
      };
      return {
        timestamp: new Date().toISOString(),
        services: friendlyServices,
        allUp: Object.values(databases).every((d) => d.status === 'up'),
      };
    },

    getCapabilities() {
      return {
        databaseSchemaPreserved: true,
        modules: [
          { key: 'dashboard', label: 'Dashboard', status: 'live', note: 'Live sales, orders, sellers, customers, and catalog metrics.' },
          { key: 'sellers', label: 'Seller Management', status: 'live', note: 'Seller directory, Business & Bank KYC review/approval, profiles, sales summary, and suspension controls.' },
          { key: 'products', label: 'Product Management', status: 'live', note: 'Marketplace-wide catalog monitor, Product Pre-Approval queue, stock alerts, customer reviews, and listing visibility control.' },
          { key: 'categories', label: 'Category Management', status: 'read_only', note: 'Live category tree, SKU distribution, and product attribute filters.' },
          { key: 'orders', label: 'Order Management', status: 'partial', note: 'Order-grouped view with customer delivery info and per-seller packing breakdown.' },
          { key: 'customers', label: 'Customer Management', status: 'live', note: 'Customer directory, saved addresses, and purchase history.' },
          { key: 'payments', label: 'Payments & Transactions', status: 'partial', note: 'Order checkout ledger and payment mode breakdown across sellers.' },
          { key: 'earnings', label: 'Seller Earnings & Commission', status: 'partial', note: 'Verified gross sales with dynamic commission estimation from Settings rules.' },
          { key: 'settlements', label: 'Seller Settlements / Payouts', status: 'blocked', note: 'Awaiting seller bank onboarding and payment gateway payout integration.' },
          { key: 'returns', label: 'Returns & Refunds', status: 'blocked', note: 'Awaiting return request workflows and payment gateway refund integration.' },
          { key: 'promotions', label: 'Offers & Promotions', status: 'partial', note: 'Storefront promo banners and live discounted product offers.' },
          { key: 'reports', label: 'Reports & Analytics', status: 'live', note: 'Marketplace sales, seller, inventory, category, order, and customer reports with CSV export.' },
          { key: 'users', label: 'Admin Profile & Roles', status: 'partial', note: 'Admin profile customization and marketplace team role matrix.' },
          { key: 'notifications', label: 'Notifications', status: 'live', note: 'Real-time operational alerts for orders, unpacked shipments, and low stock.' },
          { key: 'settings', label: 'Settings', status: 'live', note: 'Marketplace business rules, shipping thresholds, commission percentage, and return policies.' },
          { key: 'activity_logs', label: 'Activity Logs', status: 'live', note: 'Unified marketplace activity feed across orders, signups, reviews, and rule changes.' },
        ],
      };
    },

    async getSettings() {
      const sys = await this.getSystemStatus();
      const rules = rulesStore.getRules();
      return {
        rules,
        serviceHealth: {
          allOperational: sys.allUp,
          checkedAt: sys.timestamp,
          services: Object.values(sys.services),
        },
      };
    },

    updateSettings(patch, actorEmail) {
      const updated = rulesStore.updateRules(patch, actorEmail || env.admin.email || 'admin');
      clearAdminCache();
      return {
        updated: true,
        rules: updated,
      };
    },

    updateAdminProfile(patch, actorEmail) {
      const profile = rulesStore.updateAdminProfile(patch, actorEmail || env.admin.email || 'admin');
      clearAdminCache();
      return {
        updated: true,
        profile,
      };
    },

    async getDashboard({ period = 'daily', fromDate, toDate } = {}) {
      const cacheKey = `dashboard:${period}:${fromDate || ''}:${toDate || ''}`;
      return cached(cacheKey, async () => {
      const [raw, sellers, prodAggs, orderAggs, bizMap, photoMap, prodApprovalMap] = await Promise.all([
        repo.getGlobalDashboardData({ period, fromDate, toDate }),
        getAllSellersCached(),
        repo.getProductAggregatesByOwner(),
        repo.getOrderAggregatesByOwner({ fromDate, toDate }),
        getBusinessRegistrationMap(),
        getProfilePhotoMap(),
        getProductApprovalsMap(),
      ]);

      const resolveEmail = buildSellerResolver(sellers);
      const sellerMap = new Map();
      let pendingSellerApprovals = bizMap.tableSupported ? 0 : null;
      for (const s of sellers) {
        const key = String(s.Emailid || '').trim().toLowerCase();
        const biz = bizMap.byEmail.get(key) || null;
        const photoFields = buildAdminSellerPhotoFields(s.id, photoMap.byEmail.get(key) || null);
        const appStatus = normalizeApprovalStatus(
          biz?.approvalStatus,
          Boolean(biz),
          bizMap.tableSupported,
          bizMap.hasApprovalColumns
        );
        if (bizMap.tableSupported && appStatus === 'Pending') {
          pendingSellerApprovals += 1;
        }
        sellerMap.set(key, {
          id: s.id,
          userName: s.UserName || '',
          email: s.Emailid || '',
          mobile: s.Mobile || '',
          activeStatus: s.ActiveStatus || 'INACTIVE',
          businessName: biz?.businessName || null,
          approvalStatus: appStatus,
          hasProfilePhoto: photoFields.hasProfilePhoto,
          profilePhotoUrl: photoFields.profilePhotoUrl,
          createdAt: s.Acc_CreatedDate || '',
          activeProducts: 0,
          totalProducts: 0,
          orders: 0,
          paidOrders: 0,
          paidUnits: 0,
          paidGrossSales: 0,
          legacyActiveGrossSales: 0,
          pendingGrossSales: 0,
        });
      }

      const segmentStats = {
        womens: { total: 0, active: 0, inactive: 0, outOfStock: 0, lowStock: 0 },
        mens: { total: 0, active: 0, inactive: 0, outOfStock: 0, lowStock: 0 },
        girls: { total: 0, active: 0, inactive: 0, outOfStock: 0, lowStock: 0 },
        boys: { total: 0, active: 0, inactive: 0, outOfStock: 0, lowStock: 0 },
        electronics: { total: 0, active: 0, inactive: 0, outOfStock: 0, lowStock: 0 },
      };

      for (const row of prodAggs) {
        const seg = row.Seg;
        if (segmentStats[seg]) {
          segmentStats[seg].total += Number(row.TotalCount || 0);
          segmentStats[seg].active += Number(row.ActiveCount || 0);
          segmentStats[seg].inactive += Number(row.InactiveCount || 0);
          segmentStats[seg].outOfStock += Number(row.OutOfStockCount || 0);
          segmentStats[seg].lowStock += Number(row.LowStockCount || 0);
        }
        const canonical = resolveEmail(row.OwnerKey);
        const sEntry = sellerMap.get(canonical);
        if (sEntry) {
          sEntry.totalProducts += Number(row.TotalCount || 0);
          sEntry.activeProducts += Number(row.ActiveCount || 0);
        }
      }

      for (const row of orderAggs) {
        const canonical = resolveEmail(row.OwnerKey);
        if (!sellerMap.has(canonical)) {
          sellerMap.set(canonical, {
            id: 0,
            userName: canonical ? canonical.split('@')[0] : 'Unassigned / Legacy',
            email: canonical || '(unassigned)',
            mobile: '',
            activeStatus: 'EXTERNAL',
            createdAt: '',
            activeProducts: 0,
            totalProducts: 0,
            orders: 0,
            paidOrders: 0,
            paidUnits: 0,
            paidGrossSales: 0,
            legacyActiveGrossSales: 0,
            pendingGrossSales: 0,
          });
        }
        const sEntry = sellerMap.get(canonical);
        sEntry.orders += Number(row.TotalOrders || 0);
        sEntry.paidOrders += Number(row.PaidOrders || 0);
        sEntry.paidUnits += Number(row.PaidUnits || 0);
        sEntry.paidGrossSales += Number(row.PaidGrossSales || 0);
        sEntry.legacyActiveGrossSales += Number(row.LegacyActiveGrossSales || 0);
        sEntry.pendingGrossSales += Number(row.PendingGrossSales || 0);
      }

      const totals = Object.values(segmentStats).reduce(
        (acc, s) => {
          acc.totalProducts += s.total;
          acc.activeProducts += s.active;
          acc.inactiveProducts += s.inactive;
          acc.outOfStockProducts += s.outOfStock;
          acc.lowStockProducts += s.lowStock;
          return acc;
        },
        { totalProducts: 0, activeProducts: 0, inactiveProducts: 0, outOfStockProducts: 0, lowStockProducts: 0 }
      );

      const os = raw.orderSummary || {};
      const mc = raw.mainCounts || {};
      const cs = raw.cartSummary || {};

      const sellerPerformance = Array.from(sellerMap.values()).sort(
        (a, b) => b.paidGrossSales - a.paidGrossSales || b.orders - a.orders || b.activeProducts - a.activeProducts
      );

      const activities = [
        ...(raw.recentOrders || []).map((o) => {
          const payDisplay = formatPaymentDisplayStatus(o.PaymentStatus, o.PaymentMode);
          return {
            id: `order-${o.OrderId}`,
            kind: 'order',
            title: `Order ${o.OrderId} (${payDisplay})`,
            subtitle: `${o.DeliveryCustomerName || o.CustomerPhone || 'Customer'} · ${o.ItemCount} item(s) · ₹${Number(o.OrderTotal || 0).toFixed(0)}`,
            timestamp: o.CreatedOn,
            status: payDisplay,
          };
        }),
        ...(raw.recentSellers || []).map((s) => ({
          id: `seller-${s.id}`,
          kind: 'seller',
          title: `Seller ${s.Title || s.Actor}`,
          subtitle: `${s.Actor} · ${s.Status}`,
          timestamp: s.Timestamp,
          status: s.Status,
        })),
        ...(raw.recentCustomers || []).map((c) => ({
          id: `customer-${c.id}`,
          kind: 'customer',
          title: `Customer ${c.Title || c.Actor}`,
          subtitle: `${c.Actor} · ${c.Status}`,
          timestamp: c.Timestamp,
          status: c.Status,
        })),
        ...(raw.recentRatings || []).map((r) => ({
          id: `rating-${r.Id}`,
          kind: 'rating',
          title: `${r.RatingValue}★ review on ${r.ProductId}`,
          subtitle: r.ReviewMessage || r.ReviewCustomerEmailid || '',
          timestamp: r.CreatedDate,
          status: `${r.RatingValue}★`,
        })),
        ...(prodApprovalMap.tableSupported
          ? prodApprovalMap.rows
              .filter((r) => resolveProductApprovalState(r, true).approvalStatus === 'Pending')
              .slice(0, 5)
              .map((r) => ({
                id: `prod-approval-${r.CategoryID}`,
                kind: 'product',
                title: `Product ${r.CategoryID} (${r.SubmissionType || 'New'})`,
                subtitle: `${r.ProductSegment || 'catalog'} · ${r.SellerEmail || 'Seller'} awaiting approval`,
                timestamp: r.SubmittedDate,
                status: 'Pending',
              }))
          : []),
      ]
        .sort((a, b) => parseTimestamp(b.timestamp) - parseTimestamp(a.timestamp))
        .slice(0, 12);

      const topProducts = (raw.topProducts || []).map((p) => ({
        categoryId: p.ProductId,
        productTitle: p.ProductTitle || p.ProductId,
        ownerEmail: resolveEmail(p.OwnerEmail || '') || '(unassigned)',
        orderCount: Number(p.OrderCount || 0),
        unitsSold: Number(p.UnitsSold || 0),
        grossSales: Number(p.GrossSales || 0),
        paidSales: Number(p.PaidSales || 0),
        imageUrl: p.ProductId ? buildProductImagePath(p.ProductId, 1) : null,
      }));
      prodService?.prewarmSlotOneImages?.(topProducts.map((t) => t.categoryId).filter(Boolean));

      const activeRules = rulesStore.getRules();
      const commissionPct = Number(activeRules.commissionPercent || 0);
      const paidItemSalesNum = Number(os.PaidItemSales || 0);
      const estimatedCommission =
        commissionPct > 0 ? Math.round((paidItemSalesNum * commissionPct) / 100 * 100) / 100 : null;

      const pendingProductApprovals = prodApprovalMap.tableSupported
        ? prodApprovalMap.rows.filter(
            (r) => resolveProductApprovalState(r, true).approvalStatus === 'Pending'
          ).length
        : null;
      const rejectedProductApprovals = prodApprovalMap.tableSupported
        ? prodApprovalMap.rows.filter(
            (r) => resolveProductApprovalState(r, true).approvalStatus === 'Rejected'
          ).length
        : null;

      return {
        period,
        fromDate: fromDate || null,
        toDate: toDate || null,
        commissionPercent: commissionPct,
        kpis: {
          confirmedPaidSales: Number(os.PaidOrderTotalSales || 0),
          confirmedPaidItemSales: paidItemSalesNum,
          legacyActiveSales: Number(os.LegacyActiveTotalSales || 0),
          pendingPaymentValue: Number(os.PendingOrderTotalValue || 0),
          totalOrders: Number(os.TotalOrders || 0),
          paidOrders: Number(os.PaidOrders || 0),
          legacyActiveOrders: Number(os.LegacyActiveOrders || 0),
          pendingOrders: Number(os.PendingOrders || 0),
          fullyPackedPaidOrders: Number(os.FullyPackedPaidOrders || 0),
          awaitingPackPaidOrders: Number(os.AwaitingPackPaidOrders || 0),
          multiSellerOrders: Number(os.MultiSellerOrders || 0),
          totalCustomers: Number(mc.TotalCustomers || 0),
          activeCustomers: Number(mc.ActiveCustomers || 0),
          totalSellers: Number(mc.TotalSellers || 0),
          activeSellers: Number(mc.ActiveSellers || 0),
          inactiveSellers: Number(mc.InactiveSellers || 0),
          totalReviews: Number(mc.TotalReviews || 0),
          activeCartLines: Number(cs.ActiveCartLines || 0),
          activeCartUnits: Number(cs.ActiveCartUnits || 0),
          ...totals,
          pendingSellerApprovals,
          pendingProductApprovals,
          rejectedProductApprovals,
          totalPlatformCommission: estimatedCommission,
          pendingSellerPayouts: null,
        },
        segmentStats,
        ordersByStatus: [
          { status: 'PAID (Packed)', count: Number(os.FullyPackedPaidOrders || 0), tone: 'good' },
          { status: 'PAID (Awaiting Pack)', count: Number(os.AwaitingPackPaidOrders || 0), tone: 'warn' },
          { status: 'Legacy ACTIVE', count: Number(os.LegacyActiveOrders || 0), tone: 'info' },
          { status: 'Pending Payment', count: Number(os.PendingOrders || 0), tone: 'muted' },
        ],
        salesTrend: (raw.salesTrend || []).map((t) => ({
          bucket: t.Bucket,
          totalOrders: Number(t.TotalOrders || 0),
          paidOrders: Number(t.PaidOrders || 0),
          legacyActiveOrders: Number(t.LegacyActiveOrders || 0),
          pendingOrders: Number(t.PendingOrders || 0),
          paidSales: Number(t.PaidSales || 0),
          legacyActiveSales: Number(t.LegacyActiveSales || 0),
          pendingSales: Number(t.PendingSales || 0),
        })),
        sellerPerformance,
        topSellers: sellerPerformance.slice(0, 5),
        topProducts,
        recentActivities: activities,
      };
      });
    },

    async listSellers({ status = 'all', search = '', sortBy = 'newest', pageIndex = 1, pageSize = 20 } = {}) {
      const cacheKey = `sellers:${status}:${search}:${sortBy}:${pageIndex}:${pageSize}`;
      return cached(cacheKey, async () => {
      const [sellers, prodAggs, orderAggs, bizMap, photoMap] = await Promise.all([
        getAllSellersCached(),
        getProductAggregatesCached(),
        getOrderAggregatesCached(),
        getBusinessRegistrationMap(),
        getProfilePhotoMap(),
      ]);

      const resolveEmail = buildSellerResolver(sellers);
      const prodByOwner = new Map();
      for (const row of prodAggs) {
        const key = resolveEmail(row.OwnerKey);
        if (!prodByOwner.has(key)) prodByOwner.set(key, emptySellerProductBucket());
        const b = prodByOwner.get(key);
        b.total += Number(row.TotalCount || 0);
        b.active += Number(row.ActiveCount || 0);
        b.inactive += Number(row.InactiveCount || 0);
        b.outOfStock += Number(row.OutOfStockCount || 0);
        b.lowStock += Number(row.LowStockCount || 0);
        if (b.bySegment[row.Seg] !== undefined) b.bySegment[row.Seg] += Number(row.ActiveCount || 0);
      }

      const ordByOwner = new Map();
      for (const row of orderAggs) {
        const key = resolveEmail(row.OwnerKey);
        if (!ordByOwner.has(key)) ordByOwner.set(key, emptySellerOrderBucket());
        const o = ordByOwner.get(key);
        o.totalOrders += Number(row.TotalOrders || 0);
        o.paidOrders += Number(row.PaidOrders || 0);
        o.legacyActiveOrders += Number(row.LegacyActiveOrders || 0);
        o.pendingOrders += Number(row.PendingOrders || 0);
        o.paidUnits += Number(row.PaidUnits || 0);
        o.paidGrossSales += Number(row.PaidGrossSales || 0);
        o.legacyActiveGrossSales += Number(row.LegacyActiveGrossSales || 0);
        o.pendingGrossSales += Number(row.PendingGrossSales || 0);
        o.packedLines += Number(row.PackedLines || 0);
        o.notPackedLines += Number(row.NotPackedLines || 0);
        if (row.LastOrderDate && (!o.lastOrderDate || parseTimestamp(row.LastOrderDate) > parseTimestamp(o.lastOrderDate))) {
          o.lastOrderDate = row.LastOrderDate;
        }
      }

      const q = String(search || '').trim().toLowerCase();
      let items = sellers.map((s) => {
        const key = String(s.Emailid || '').trim().toLowerCase();
        const prod = prodByOwner.get(key) || emptySellerProductBucket();
        const ord = ordByOwner.get(key) || emptySellerOrderBucket();
        const activeStatus = String(s.ActiveStatus || 'INACTIVE').toUpperCase();
        const biz = bizMap.byEmail.get(key) || null;
        const photoFields = buildAdminSellerPhotoFields(s.id, photoMap.byEmail.get(key) || null);
        const approvalStatus = normalizeApprovalStatus(
          biz?.approvalStatus,
          Boolean(biz),
          bizMap.tableSupported,
          bizMap.hasApprovalColumns
        );
        return {
          id: s.id,
          userName: s.UserName || '',
          email: s.Emailid || '',
          mobile: s.Mobile || '',
          registrationDate: s.Acc_CreatedDate || '',
          activeStatus,
          ...photoFields,
          businessRegistrationId: biz?.businessRegistrationId || null,
          businessName: biz?.businessName || null,
          businessType: biz?.businessType || null,
          businessCategory: biz?.businessCategory || null,
          businessPAN: biz?.businessPAN || null,
          gstin: biz?.gstin || null,
          bankName: biz?.bankName || null,
          approvalStatus,
          rejectionReason: biz?.rejectionReason || null,
          businessSubmittedAt: biz?.createdDate || null,
          reviewedDate: biz?.reviewedDate || null,
          products: prod,
          orders: ord,
          netEarnings: null, // Requires commission & deduction rules
        };
      });

      const summary = {
        total: items.length,
        active: items.filter((s) => s.activeStatus === 'ACTIVE').length,
        inactive: items.filter((s) => s.activeStatus !== 'ACTIVE').length,
        pendingApprovals: bizMap.tableSupported
          ? items.filter((s) => s.approvalStatus === 'Pending').length
          : null,
        approvedCount: bizMap.tableSupported
          ? items.filter((s) => s.approvalStatus === 'Approved').length
          : null,
        rejectedCount: bizMap.tableSupported
          ? items.filter((s) => s.approvalStatus === 'Rejected').length
          : null,
        notSubmittedCount: bizMap.tableSupported
          ? items.filter((s) => s.approvalStatus === 'NOT_SUBMITTED').length
          : null,
        suspendedCount: bizMap.tableSupported
          ? items.filter((s) => s.approvalStatus === 'Suspended').length
          : null,
        businessTableSupported: bizMap.tableSupported,
      };

      if (status === 'active') items = items.filter((s) => s.activeStatus === 'ACTIVE');
      else if (status === 'inactive') items = items.filter((s) => s.activeStatus !== 'ACTIVE');
      else if (status === 'pending_approval') items = items.filter((s) => s.approvalStatus === 'Pending');
      else if (status === 'approved') items = items.filter((s) => s.approvalStatus === 'Approved');
      else if (status === 'rejected') items = items.filter((s) => s.approvalStatus === 'Rejected');
      else if (status === 'not_submitted') items = items.filter((s) => s.approvalStatus === 'NOT_SUBMITTED');
      else if (status === 'suspended') items = items.filter((s) => s.approvalStatus === 'Suspended');

      if (q) {
        items = items.filter(
          (s) =>
            String(s.id).includes(q) ||
            s.userName.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q) ||
            s.mobile.toLowerCase().includes(q) ||
            String(s.businessName || '').toLowerCase().includes(q) ||
            String(s.businessType || '').toLowerCase().includes(q) ||
            String(s.businessPAN || '').toLowerCase().includes(q) ||
            String(s.gstin || '').toLowerCase().includes(q)
        );
      }

      items.sort((a, b) => {
        if (sortBy === 'oldest') return a.id - b.id;
        if (sortBy === 'sales_desc') return b.orders.paidGrossSales - a.orders.paidGrossSales;
        if (sortBy === 'orders_desc') return b.orders.totalOrders - a.orders.totalOrders;
        if (sortBy === 'products_desc') return b.products.active - a.products.active;
        if (sortBy === 'name_asc') return a.userName.localeCompare(b.userName);
        return b.id - a.id;
      });

      const totalRecords = items.length;
      const start = (pageIndex - 1) * pageSize;
      return {
        status,
        search: search || null,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        summary,
        items: items.slice(start, start + pageSize),
      };
      });
    },

    async getSellerDetail(email) {
      const [seller, prodAggs, orderAggs, earningsRaw, allSellers, regDirect, photoDirect] = await Promise.all([
        repo.getSellerByEmailRaw(email),
        repo.getProductAggregatesByOwner(),
        repo.getOrderAggregatesByOwner(),
        repo.getEarningsBreakdownRaw({ sellerEmail: email }),
        getAllSellersCached(),
        typeof repo.getBusinessRegistrationByEmail === 'function'
          ? repo.getBusinessRegistrationByEmail(email)
          : Promise.resolve(null),
        typeof repo.getSellerProfilePhotoMetaByEmail === 'function'
          ? repo.getSellerProfilePhotoMetaByEmail(email)
          : Promise.resolve(null),
      ]);

      if (!seller) {
        throw new AppError(`Seller "${email}" was not found.`, 404, 'SELLER_NOT_FOUND');
      }

      let resolvedPhotoInput = photoDirect;
      if (!resolvedPhotoInput) {
        const photoMap = await getProfilePhotoMap();
        const key = String(seller.Emailid || email).trim().toLowerCase();
        resolvedPhotoInput = photoMap.byEmail.get(key) || null;
      }
      const photoFields = buildAdminSellerPhotoFields(seller.id, resolvedPhotoInput);

      let bizState;
      if (regDirect) {
        bizState = resolveSellerApprovalState(regDirect);
      } else {
        const bizMap = await getBusinessRegistrationMap();
        const key = String(seller.Emailid || email).trim().toLowerCase();
        const rec = bizMap.byEmail.get(key) || null;
        bizState = {
          tableSupported: bizMap.tableSupported,
          hasApprovalColumns: bizMap.hasApprovalColumns,
          businessRegistration: rec,
          approvalStatus: normalizeApprovalStatus(
            rec?.approvalStatus,
            Boolean(rec),
            bizMap.tableSupported,
            bizMap.hasApprovalColumns
          ),
          rejectionReason: rec?.rejectionReason || null,
          reviewedDate: rec?.reviewedDate || null,
        };
      }

      const resolveEmail = buildSellerResolver(allSellers);
      const targetKey = String(seller.Emailid || email).trim().toLowerCase();
      const products = emptySellerProductBucket();
      for (const row of prodAggs) {
        if (resolveEmail(row.OwnerKey) !== targetKey) continue;
        products.total += Number(row.TotalCount || 0);
        products.active += Number(row.ActiveCount || 0);
        products.inactive += Number(row.InactiveCount || 0);
        products.outOfStock += Number(row.OutOfStockCount || 0);
        products.lowStock += Number(row.LowStockCount || 0);
        if (products.bySegment[row.Seg] !== undefined) {
          products.bySegment[row.Seg] += Number(row.ActiveCount || 0);
        }
      }

      const orders = emptySellerOrderBucket();
      for (const row of orderAggs) {
        if (resolveEmail(row.OwnerKey) !== targetKey) continue;
        orders.totalOrders += Number(row.TotalOrders || 0);
        orders.paidOrders += Number(row.PaidOrders || 0);
        orders.legacyActiveOrders += Number(row.LegacyActiveOrders || 0);
        orders.pendingOrders += Number(row.PendingOrders || 0);
        orders.paidUnits += Number(row.PaidUnits || 0);
        orders.paidGrossSales += Number(row.PaidGrossSales || 0);
        orders.legacyActiveGrossSales += Number(row.LegacyActiveGrossSales || 0);
        orders.pendingGrossSales += Number(row.PendingGrossSales || 0);
        orders.packedLines += Number(row.PackedLines || 0);
        orders.notPackedLines += Number(row.NotPackedLines || 0);
        orders.lastOrderDate = row.LastOrderDate || orders.lastOrderDate;
      }

      const activeRules = rulesStore.getRules();
      const commPct = Number(activeRules.commissionPercent || 0);
      const sellerComm = commPct > 0 ? Math.round((orders.paidGrossSales * commPct) / 100 * 100) / 100 : null;
      const sellerNet = sellerComm !== null ? Math.round((orders.paidGrossSales - sellerComm) * 100) / 100 : null;

      return {
        seller: {
          id: seller.id,
          userName: seller.UserName || '',
          email: seller.Emailid || '',
          mobile: seller.Mobile || '',
          registrationDate: seller.Acc_CreatedDate || '',
          activeStatus: String(seller.ActiveStatus || 'INACTIVE').toUpperCase(),
          ...photoFields,
        },
        profilePhoto: {
          hasProfilePhoto: photoFields.hasProfilePhoto,
          profilePhotoUrl: photoFields.profilePhotoUrl,
          updatedAt: photoFields.profilePhotoUpdatedAt,
          fileName: photoFields.profilePhotoFileName,
          contentType: photoFields.profilePhotoContentType,
          tableSupported:
            resolvedPhotoInput && typeof resolvedPhotoInput === 'object' && 'tableSupported' in resolvedPhotoInput
              ? Boolean(resolvedPhotoInput.tableSupported)
              : true,
        },
        products,
        orders,
        earnings: {
          monthly: (earningsRaw.monthly || []).map((m) => ({
            month: m.MonthKey,
            ordersCount: Number(m.OrdersCount || 0),
            units: Number(m.Units || 0),
            paidGrossSales: Number(m.PaidGrossSales || 0),
            legacyActiveSales: Number(m.LegacyActiveSales || 0),
            pendingSales: Number(m.PendingSales || 0),
          })),
          byPaymentMode: (earningsRaw.byMode || []).map((r) => ({
            paymentMode: r.PaymentMode,
            paymentStatus: r.PaymentStatus,
            paymentDisplayStatus: formatPaymentDisplayStatus(r.PaymentStatus, r.PaymentMode),
            ordersCount: Number(r.OrdersCount || 0),
            amount: Number(r.LineAmount || 0),
          })),
          commissionPolicyConfigured: commPct > 0,
          commissionPercent: commPct,
          commissionAmount: sellerComm,
          netEarnings: sellerNet,
          pendingSettlements: null,
          completedPayouts: null,
        },
        extendedProfileSupported: bizState.tableSupported,
        approvalStatus: bizState.approvalStatus,
        rejectionReason: bizState.rejectionReason,
        reviewedDate: bizState.reviewedDate,
        businessRegistration: bizState.businessRegistration,
        missingFieldsNote: !bizState.tableSupported
          ? 'BusinessRegistrationDetails table is not available in this database.'
          : !bizState.businessRegistration
            ? 'Seller has not submitted Business & Bank Registration details yet.'
            : '',
      };
    },

    async updateSellerBusinessApproval(email, { approvalStatus, rejectionReason = null }) {
      const seller = await repo.getSellerByEmailRaw(email);
      if (!seller) {
        throw new AppError(`Seller "${email}" was not found.`, 404, 'SELLER_NOT_FOUND');
      }

      const canonicalEmail = String(seller.Emailid || email).trim();
      const { latest } = await repo.updateSellerBusinessApproval(canonicalEmail, {
        approvalStatus,
        rejectionReason,
      });
      clearAdminCache();

      const nextState = resolveSellerApprovalState(latest);
      return {
        email: canonicalEmail,
        approvalStatus: nextState.approvalStatus,
        rejectionReason: nextState.rejectionReason,
        reviewedDate: nextState.reviewedDate,
        businessRegistration: nextState.businessRegistration,
        updated: true,
        effect:
          nextState.approvalStatus === 'Approved'
            ? 'Seller Business Registration approved. Seller can now access Seller Hub and list products.'
            : nextState.approvalStatus === 'Rejected'
              ? 'Seller Business Registration rejected. Seller will see the rejection reason and can edit/re-submit.'
              : nextState.approvalStatus === 'Suspended'
                ? 'Seller Business Registration suspended. Seller Hub tools are blocked until restored.'
                : 'Seller Business Registration moved back to Pending Admin review.',
      };
    },

    async updateSellerStatus(email, activeStatus) {
      const updated = await repo.updateSellerAccountActiveStatus(email, activeStatus);
      if (!updated) {
        throw new AppError(`Seller "${email}" not found.`, 404, 'SELLER_NOT_FOUND');
      }
      clearAdminCache();
      return {
        email,
        activeStatus,
        updated: true,
        effect:
          activeStatus === 'ACTIVE'
            ? 'Seller account activated and permitted to sign in.'
            : 'Seller account suspended (seller sign-in is now blocked until reactivated).',
      };
    },

    async listProducts(query) {
      const {
        segment = 'all',
        status = 'all',
        approvalStatus = 'all',
        stockStatus = 'all',
        ownerEmail = '',
        categoryName = '',
        brandName = '',
        search = '',
        sortBy = 'newest',
        pageIndex = 1,
        pageSize = 20,
      } = query || {};

      if (segment !== 'all' && !resolveSegmentByName(segment)) {
        throw new AppError(`Invalid segment "${segment}".`, 400, 'INVALID_SEGMENT');
      }

      const normApproval = String(approvalStatus || 'all').trim().toLowerCase();
      const prodApprovalMap = await getProductApprovalsMap();
      const approvalSummary = {
        pending: 0,
        approvedTracked: 0,
        rejected: 0,
        suspended: 0,
      };
      if (prodApprovalMap.tableSupported) {
        for (const r of prodApprovalMap.byCategoryId.values()) {
          const st = resolveProductApprovalState(r, true).approvalStatus;
          if (st === 'Pending') approvalSummary.pending += 1;
          else if (st === 'Approved') approvalSummary.approvedTracked += 1;
          else if (st === 'Rejected') approvalSummary.rejected += 1;
          else if (st === 'Suspended') approvalSummary.suspended += 1;
        }
      }

      if (normApproval !== 'all' && !prodApprovalMap.tableSupported && normApproval !== 'approved') {
        return {
          segment,
          status,
          approvalStatus: normApproval,
          approvalTableSupported: false,
          approvalSummary,
          stockStatus,
          ownerEmail: ownerEmail || null,
          search: search || null,
          sortBy,
          pageIndex,
          pageSize,
          totalRecords: 0,
          totalPages: 1,
          segmentCounts: { womens: 0, mens: 0, girls: 0, boys: 0, electronics: 0 },
          items: [],
        };
      }

      const filterByApproval = normApproval !== 'all';
      const effectiveRepoStatus =
        filterByApproval && normApproval !== 'approved' && status !== 'deleted' ? 'all' : status;

      const [res, sellers] = await Promise.all([
        repo.listGlobalProductsPaged({
          segment,
          status: effectiveRepoStatus,
          stockStatus,
          ownerEmail,
          categoryName,
          brandName,
          search,
          sortBy,
          pageIndex: filterByApproval ? 1 : pageIndex,
          pageSize: filterByApproval ? 2000 : pageSize,
        }),
        repo.getAllSellersRaw(),
      ]);

      const resolveEmail = buildSellerResolver(sellers);
      const sellerLookup = new Map(sellers.map((s) => [String(s.Emailid || '').toLowerCase(), s]));

      const attachApproval = (item) => {
        const key = String(item.categoryId || '').trim().toUpperCase();
        const approvalState = resolveProductApprovalState(
          prodApprovalMap.byCategoryId.get(key) || null,
          prodApprovalMap.tableSupported
        );
        return {
          ...item,
          approvalStatus: approvalState.approvalStatus,
          submissionType: approvalState.submissionType,
          rejectionReason: approvalState.rejectionReason,
          submittedDate: approvalState.submittedDate,
          reviewedBy: approvalState.reviewedBy,
          reviewedDate: approvalState.reviewedDate,
          approvalTableSupported: approvalState.approvalTableSupported,
        };
      };

      let items = (res.rows || []).map((r) => attachApproval(normalizeAdminProductRow(r, r.SegKey || segment)));

      if (filterByApproval) {
        items = items.filter((it) => String(it.approvalStatus || '').toLowerCase() === normApproval);
      }

      let totalRecords = filterByApproval ? items.length : res.totalRecords;
      let segmentCounts = res.segmentCounts;
      if (filterByApproval) {
        const counts = { womens: 0, mens: 0, girls: 0, boys: 0, electronics: 0 };
        for (const it of items) {
          if (it.segment && counts[it.segment] !== undefined) counts[it.segment] += 1;
        }
        segmentCounts = counts;
      }

      if (segment === 'all' || filterByApproval) {
        items.sort((a, b) => {
          if (sortBy === 'price_asc') return a.finalPrice - b.finalPrice;
          if (sortBy === 'price_desc') return b.finalPrice - a.finalPrice;
          if (sortBy === 'stock_asc') return a.totalStock - b.totalStock;
          if (sortBy === 'stock_desc') return b.totalStock - a.totalStock;
          if (sortBy === 'name_asc') return a.productName.localeCompare(b.productName);
          const diff = parseTimestamp(b.submittedDate || b.dateAdded) - parseTimestamp(a.submittedDate || a.dateAdded);
          if (sortBy === 'oldest') return diff !== 0 ? -diff : String(a.categoryId).localeCompare(String(b.categoryId));
          return diff !== 0 ? diff : String(b.categoryId).localeCompare(String(a.categoryId));
        });
        const start = (pageIndex - 1) * pageSize;
        items = items.slice(start, start + pageSize);
      }

      const ratingMap = await repo.getRatingSummariesForIds(items.map((i) => i.categoryId));
      const enriched = items.map((item) => {
        const canonical = resolveEmail(item.ownerEmail);
        const owner = sellerLookup.get(canonical);
        const rating = ratingMap.get(String(item.categoryId).trim());
        return {
          ...item,
          ownerEmail: canonical || item.ownerEmail,
          ownerName: owner?.UserName || canonical || 'Unknown',
          rating: rating?.avgRating ?? 0,
          reviewCount: rating?.reviewCount ?? 0,
        };
      });

      prodService?.prewarmSlotOneImages?.(enriched.map((i) => i.categoryId));

      return {
        segment,
        status: effectiveRepoStatus,
        approvalStatus: normApproval,
        approvalTableSupported: prodApprovalMap.tableSupported,
        approvalSummary,
        stockStatus,
        ownerEmail: ownerEmail || null,
        search: search || null,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        segmentCounts,
        items: enriched,
      };
    },

    async getProductDetail(categoryId) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }
      const [row, ratingsMap, approvalRes] = await Promise.all([
        repo.getAdminProductDetailRaw(cfg, categoryId),
        repo.getRatingSummariesForIds([categoryId]),
        typeof repo.getProductApprovalByCategoryId === 'function'
          ? repo.getProductApprovalByCategoryId(categoryId)
          : Promise.resolve({ tableSupported: false, record: null }),
      ]);
      if (!row) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const imageSlots = [];
      for (let slot = 1; slot <= 5; slot += 1) {
        if (row[`hasImg${slot}`] || row[`img${slot}`] || row[`Img${slot}`]) {
          imageSlots.push({ slot, imageUrl: buildProductImagePath(categoryId, slot) });
        }
      }

      const approvalState = resolveProductApprovalState(
        approvalRes?.record || null,
        Boolean(approvalRes?.tableSupported)
      );

      return {
        ...normalizeAdminProductRow(row, cfg.segment, ratingsMap.get(categoryId)),
        approvalStatus: approvalState.approvalStatus,
        submissionType: approvalState.submissionType,
        rejectionReason: approvalState.rejectionReason,
        submittedDate: approvalState.submittedDate,
        reviewedBy: approvalState.reviewedBy,
        reviewedDate: approvalState.reviewedDate,
        approvalTableSupported: approvalState.approvalTableSupported,
        description: row.Description || '',
        material: row.Material || '',
        pattern: row.Pattern || '',
        style: row.Style || row.ProductType || '',
        gender: row.Gender || '',
        fitType: row.FitType || '',
        sleeveType: row.Sleevetype || '',
        neckStyle: row.Neckstyle || '',
        manufacturer: row.Manufacturer || '',
        packer: row.Packer || '',
        itemWeight: row.ItemWeight || '',
        modelNumber: row.ModelNumber || '',
        modelName: row.ModelName || '',
        warrantyDescription: row.WarrantyDescription || '',
        imageSlots,
      };
    },

    async updateProductStatus(categoryId, isActive) {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }
      if (isActive === 'Yes' && typeof repo.getProductApprovalByCategoryId === 'function') {
        const approvalRes = await repo.getProductApprovalByCategoryId(categoryId);
        const approvalState = resolveProductApprovalState(
          approvalRes?.record || null,
          Boolean(approvalRes?.tableSupported)
        );
        if (!canActivateProductForApprovalState(approvalState)) {
          throw new AppError(
            `Product "${categoryId}" is currently ${approvalState.approvalStatus}. Approve it first before making it Active.`,
            409,
            'PRODUCT_APPROVAL_REQUIRED'
          );
        }
      }
      const affected = await repo.setAdminProductActive(cfg, categoryId, isActive);
      if (!affected) {
        throw new AppError(`Product "${categoryId}" not found or permanently deleted.`, 404, 'PRODUCT_NOT_FOUND');
      }
      prodService?.invalidateProductImageCache?.(categoryId);
      prodService?.invalidateHomeCache?.();
      clearAdminCache();
      return { categoryId, segment: cfg.segment, isActive, updated: true };
    },

    async updateProductApproval(categoryId, { approvalStatus, rejectionReason = null }, reviewedBy = 'admin') {
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }
      const row = await repo.getAdminProductDetailRaw(cfg, categoryId);
      if (!row || String(row.IsActive || '').trim().toUpperCase() === 'DELETED') {
        throw new AppError(`Product "${categoryId}" not found or permanently deleted.`, 404, 'PRODUCT_NOT_FOUND');
      }
      if (typeof repo.updateProductApprovalDecision !== 'function') {
        throw new NotImplementedFeatureError(
          'Product Approval Moderation',
          'Product approval repository method is not available.'
        );
      }

      const ownerEmail = String(row.OwnerEmailId || row.OwnerEmailID || '').trim();
      const dec = await repo.updateProductApprovalDecision(categoryId, {
        segment: cfg.segment,
        sellerEmail: ownerEmail,
        approvalStatus,
        rejectionReason,
        reviewedBy,
      });

      const nextIsActive = approvalStatus === 'Approved' ? 'Yes' : 'No';
      await repo.setAdminProductActive(cfg, categoryId, nextIsActive);

      prodService?.invalidateProductImageCache?.(categoryId);
      prodService?.invalidateHomeCache?.();
      clearAdminCache();

      const approvalState = resolveProductApprovalState(dec.record, true);
      const effectMap = {
        Approved: `Product ${categoryId} approved and set Active in storefront.`,
        Rejected: `Product ${categoryId} rejected and hidden from storefront. Seller can edit & resubmit.`,
        Suspended: `Product ${categoryId} suspended and deactivated from storefront.`,
        Pending: `Product ${categoryId} moved back to Pending Approval (hidden from storefront).`,
      };

      return {
        categoryId,
        segment: cfg.segment,
        isActive: nextIsActive,
        approvalStatus: approvalState.approvalStatus,
        submissionType: approvalState.submissionType,
        rejectionReason: approvalState.rejectionReason,
        submittedDate: approvalState.submittedDate,
        reviewedBy: approvalState.reviewedBy,
        reviewedDate: approvalState.reviewedDate,
        updated: true,
        effect: effectMap[approvalState.approvalStatus] || `Product ${categoryId} updated to ${approvalState.approvalStatus}.`,
      };
    },

    async listRatings(query) {
      const { productId, minRating, search, pageIndex = 1, pageSize = 20 } = query || {};
      const { rows, totalRecords } = await repo.listProductRatingsPaged({
        productId,
        minRating,
        search,
        pageIndex,
        pageSize,
      });
      return {
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items: rows.map((r) => ({
          id: r.Id,
          productId: r.ProductId,
          ratingValue: Number(r.RatingValue || 0),
          createdDate: r.CreatedDate,
          reviewMessage: r.ReviewMessage || '',
          reviewerEmail: r.ReviewCustomerEmailid || '',
          reviewerCount: r.ReviewerCount || '',
        })),
      };
    },

    async getCategories() {
      return cached('categories', async () => {
      const raw = await repo.getCategoriesOverviewRaw();
      const taxonomyBySeg = { womens: [], mens: [], girls: [], boys: [] };
      for (const r of raw.taxonomyRows || []) {
        if (taxonomyBySeg[r.Seg]) {
          taxonomyBySeg[r.Seg].push({ id: r.id, name: String(r.Name || '').trim(), code: String(r.Code || '').trim() });
        }
      }

      const skuGroups = [
        ...(raw.apparelGroups || []).map((g) => ({
          segment: g.Seg,
          categoryName: g.CategoryName || '(none)',
          productName: g.ProductName || '(unnamed)',
          productType: '',
          totalSkus: Number(g.TotalSkus || 0),
          activeSkus: Number(g.ActiveSkus || 0),
          inactiveSkus: Number(g.InactiveSkus || 0),
          outOfStockSkus: Number(g.OutOfStockSkus || 0),
          totalStock: Number(g.TotalStock || 0),
        })),
        ...(raw.electronicsGroups || []).map((g) => ({
          segment: 'electronics',
          categoryName: g.CategoryName || 'Electronics',
          productName: g.ProductName || '(unnamed)',
          productType: g.ProductType || '',
          totalSkus: Number(g.TotalSkus || 0),
          activeSkus: Number(g.ActiveSkus || 0),
          inactiveSkus: Number(g.InactiveSkus || 0),
          outOfStockSkus: Number(g.OutOfStockSkus || 0),
          totalStock: Number(g.TotalStock || 0),
        })),
      ];

      const segmentSummary = SEGMENT_LIST.map((seg) => {
        const groups = skuGroups.filter((g) => g.segment === seg);
        const configured = taxonomyBySeg[seg]?.length || 0;
        return {
          segment: seg,
          configuredTaxonomyCount: configured,
          distinctProductCategories: groups.length,
          totalSkus: groups.reduce((s, g) => s + g.totalSkus, 0),
          activeSkus: groups.reduce((s, g) => s + g.activeSkus, 0),
          totalStock: groups.reduce((s, g) => s + g.totalStock, 0),
        };
      });

      return {
        segmentSummary,
        skuGroups,
        taxonomyBySegment: taxonomyBySeg,
        attributeTables: (raw.attributeCounts || []).map((a) => ({
          name: FRIENDLY_ATTR_NAMES[a.Name] || a.Name,
          count: Number(a.Total || 0),
        })),
        writeSupported: false,
        writeNote:
          'Categories are synchronized directly with your active storefront catalog listings in read-only mode.',
      };
      });
    },

    async listOrders(query) {
      const {
        status = 'all',
        paymentMode = '',
        sellerEmail = '',
        fromDate,
        toDate,
        search = '',
        sortBy = 'newest',
        pageIndex = 1,
        pageSize = 20,
      } = query || {};

      const cacheKey = `orders:${status}:${paymentMode}:${sellerEmail}:${fromDate || ''}:${toDate || ''}:${search}:${sortBy}:${pageIndex}:${pageSize}`;
      return cached(cacheKey, async () => {
      const [{ headers, lines, totalRecords }, sellers] = await Promise.all([
        repo.listGlobalOrdersPaged({
          status,
          paymentMode,
          sellerEmail,
          fromDate,
          toDate,
          search,
          sortBy,
          pageIndex,
          pageSize,
        }),
        getAllSellersCached(),
      ]);

      const resolveEmail = buildSellerResolver(sellers);
      const linesByOrder = new Map();
      for (const line of lines) {
        const oid = String(line.OrderId);
        if (!linesByOrder.has(oid)) linesByOrder.set(oid, []);
        linesByOrder.get(oid).push(line);
      }

      const items = headers.map((h) => {
        const orderLines = linesByOrder.get(String(h.OrderId)) || [];
        const sellerMap = new Map();
        for (const l of orderLines) {
          const canonical = resolveEmail(l.ProductOwnerEmailId) || '(unassigned)';
          if (!sellerMap.has(canonical)) {
            sellerMap.set(canonical, {
              sellerEmail: canonical,
              lineCount: 0,
              grossAmount: 0,
              packedCount: 0,
              notPackedCount: 0,
            });
          }
          const entry = sellerMap.get(canonical);
          entry.lineCount += 1;
          entry.grossAmount += Number(l.Amount || 0);
          if (String(l.PackingStatus || '') === 'Packed') entry.packedCount += 1;
          else entry.notPackedCount += 1;
        }

        return {
          orderId: h.OrderId,
          createdOn: h.CreatedOn,
          paymentStatus: h.PaymentStatus || 'Pending',
          paymentDisplayStatus: formatPaymentDisplayStatus(h.PaymentStatus || 'Pending', h.PaymentMode),
          paymentMode: h.PaymentMode || '',
          message: h.Message || '',
          customerName: h.DeliveryCustomerName || h.CustomerName || 'Customer',
          customerEmail: h.CustomerEmail || '',
          customerPhone: h.CustomerPhone || '',
          deliveryCity: h.DeliveryCustomerCity || '',
          deliveryState: h.DeliveryCustomerState || '',
          deliveryPincode: h.DeliveryCustomerPincode || '',
          itemsSubtotal: Number(h.ItemsSubtotal || 0),
          deliveryCharges: Number(h.DeliveryCharges || 0),
          orderTotal: Number(h.OrderTotal || 0),
          lineCount: Number(h.LineCount || orderLines.length),
          totalQty: Number(h.TotalQty || 0),
          sellerCount: sellerMap.size || Number(h.SellerCount || 0),
          isMultiSeller: (sellerMap.size || Number(h.SellerCount || 0)) > 1,
          sellers: Array.from(sellerMap.values()),
          packingSummary: summarizeOrderPacking(Number(h.PackedLines || 0), Number(h.NotPackedLines || 0)),
          packedLines: Number(h.PackedLines || 0),
          notPackedLines: Number(h.NotPackedLines || 0),
        };
      });

      return {
        status,
        paymentMode: paymentMode || 'all',
        sellerEmail: sellerEmail || null,
        fromDate: fromDate || null,
        toDate: toDate || null,
        search: search || null,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items,
      };
      });
    },

    async getOrderDetail(orderId) {
      return cached(`orderDetail:${String(orderId || '').trim().toUpperCase()}`, async () => {
      const [rawLines, sellers] = await Promise.all([
        repo.getAdminOrderDetailById(orderId),
        getAllSellersCached(),
      ]);

      if (!rawLines.length) {
        throw new AppError(`Order "${orderId}" not found.`, 404, 'ORDER_NOT_FOUND');
      }

      const resolveEmail = buildSellerResolver(sellers);
      const sellerLookup = new Map(sellers.map((s) => [String(s.Emailid || '').toLowerCase(), s]));
      const first = rawLines[0];
      const normalizedLines = rawLines.map(normalizeOrderRow);

      let itemsSubtotal = 0;
      let packedLines = 0;
      let maxOrderTotal = 0;
      let maxDelivery = 0;
      const sellerGroupsMap = new Map();

      for (const l of normalizedLines) {
        itemsSubtotal += l.amount;
        if (l.packingStatus === 'Packed') packedLines += 1;
        if (l.totalAmount > maxOrderTotal) maxOrderTotal = l.totalAmount;
        if (l.totalDeliveryCharges > maxDelivery) maxDelivery = l.totalDeliveryCharges;

        const canonical = resolveEmail(l.ownerEmail) || '(unassigned)';
        if (!sellerGroupsMap.has(canonical)) {
          const sellerRow = sellerLookup.get(canonical);
          sellerGroupsMap.set(canonical, {
            sellerEmail: canonical,
            sellerName: sellerRow?.UserName || canonical,
            subtotal: 0,
            packedCount: 0,
            items: [],
          });
        }
        const grp = sellerGroupsMap.get(canonical);
        grp.subtotal += l.amount;
        if (l.packingStatus === 'Packed') grp.packedCount += 1;
        grp.items.push(l);
      }

      prodService?.prewarmSlotOneImages?.(normalizedLines.map((l) => l.categoryId).filter(Boolean));

      return {
        orderId: first.OrderId,
        createdOn: first.CreatedOn,
        paymentMode: first.PaymentMode || '',
        paymentStatus: first.PaymentStatus || '',
        paymentDisplayStatus: formatPaymentDisplayStatus(first.PaymentStatus, first.PaymentMode),
        message: first.Message || '',
        customer: {
          name: first.DeliveryCustomerName || first.CustomerName || 'Customer',
          accountName: first.CustomerName || '',
          email: first.CustomerEmail || '',
          phone: first.CustomerPhone || '',
        },
        deliveryAddress: {
          name: first.DeliveryCustomerName || '',
          houseNo: first.DeliveryCustomerHouseNo || '',
          city: first.DeliveryCustomerCity || '',
          district: first.DeliveryCustomerDistrictname || '',
          state: first.DeliveryCustomerdeliveryState || '',
          country: first.DeliveryCustomerdeliveryCountry || '',
          pincode: first.DeliveryCustomerpincode || '',
        },
        itemsSubtotal,
        deliveryCharges: maxDelivery,
        orderTotal: maxOrderTotal || itemsSubtotal + maxDelivery,
        lineCount: normalizedLines.length,
        packingSummary: summarizeOrderPacking(packedLines, normalizedLines.length - packedLines),
        sellerCount: sellerGroupsMap.size,
        isMultiSeller: sellerGroupsMap.size > 1,
        sellerGroups: Array.from(sellerGroupsMap.values()),
        lines: normalizedLines,
      };
      });
    },

    async listCustomers({ status = 'all', search = '', sortBy = 'newest', pageIndex = 1, pageSize = 20 } = {}) {
      const cacheKey = `customers:${status}:${search}:${sortBy}:${pageIndex}:${pageSize}`;
      return cached(cacheKey, async () => {
      const { customers, addresses, orderAggs } = await getCustomersOverviewCached();

      const addrByMobile = new Map();
      for (const a of addresses) {
        const m = String(a.MobileNo || '').trim();
        if (!m) continue;
        const existing = addrByMobile.get(m);
        const isDef = String(a.DefaultAddress || '').toUpperCase() === 'YES';
        if (!existing || (!existing.isDefault && isDef)) {
          addrByMobile.set(m, {
            name: a.Name || '',
            city: a.City || '',
            state: a.State || '',
            pincode: a.Pincode || '',
            isDefault: isDef,
            count: (existing?.count || 0) + 1,
          });
        } else {
          existing.count += 1;
        }
      }

      const ordByPhone = new Map();
      for (const o of orderAggs) {
        ordByPhone.set(String(o.Phone || '').trim(), {
          totalOrders: Number(o.TotalOrders || 0),
          paidOrders: Number(o.PaidOrders || 0),
          legacyActiveOrders: Number(o.LegacyActiveOrders || 0),
          pendingOrders: Number(o.PendingOrders || 0),
          paidSpend: Number(o.PaidSpend || 0),
          completedSpend: Number(o.CompletedSpend || 0),
          lastOrderDate: o.LastOrderDate || null,
        });
      }

      const q = String(search || '').trim().toLowerCase();
      let items = customers.map((c) => {
        const m = String(c.Mobile || '').trim();
        const addr = addrByMobile.get(m);
        const ord = ordByPhone.get(m) || {
          totalOrders: 0,
          paidOrders: 0,
          legacyActiveOrders: 0,
          pendingOrders: 0,
          paidSpend: 0,
          completedSpend: 0,
          lastOrderDate: null,
        };
        return {
          id: c.id,
          name: addr?.name || '',
          email: c.Emailid || '',
          mobile: m,
          createdAt: c.Acc_CreateDate || '',
          isActive: String(c.IsActive || 'INACTIVE').toUpperCase(),
          otpVerified: String(c.OTPverified || ''),
          city: addr?.city || '',
          state: addr?.state || '',
          savedAddresses: addr?.count || 0,
          ...ord,
        };
      });

      if (status === 'active') items = items.filter((c) => c.isActive === 'ACTIVE');
      else if (status === 'inactive') items = items.filter((c) => c.isActive !== 'ACTIVE');

      if (q) {
        items = items.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.mobile.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q)
        );
      }

      items.sort((a, b) => {
        if (sortBy === 'oldest') return a.id - b.id;
        if (sortBy === 'spend_desc') return b.completedSpend - a.completedSpend;
        if (sortBy === 'orders_desc') return b.totalOrders - a.totalOrders;
        if (sortBy === 'email_asc') return a.email.localeCompare(b.email);
        return b.id - a.id;
      });

      const summary = {
        total: customers.length,
        active: customers.filter((c) => String(c.IsActive || '').toUpperCase() === 'ACTIVE').length,
        inactive: customers.filter((c) => String(c.IsActive || '').toUpperCase() !== 'ACTIVE').length,
      };

      const totalRecords = items.length;
      const start = (pageIndex - 1) * pageSize;
      return {
        status,
        search: search || null,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        summary,
        items: items.slice(start, start + pageSize),
      };
      });
    },

    async getCustomerDetail(mobile) {
      const { account, addresses, orderLines } = await repo.getCustomerDetailByMobile(mobile);
      if (!account && !addresses.length && !orderLines.length) {
        throw new AppError(`Customer with mobile "${mobile}" not found.`, 404, 'CUSTOMER_NOT_FOUND');
      }

      const ordersMap = new Map();
      for (const l of orderLines) {
        if (!ordersMap.has(l.OrderId)) {
          ordersMap.set(l.OrderId, {
            orderId: l.OrderId,
            createdOn: l.CreatedOn,
            paymentMode: l.PaymentMode || '',
            paymentStatus: l.PaymentStatus || '',
            paymentDisplayStatus: formatPaymentDisplayStatus(l.PaymentStatus, l.PaymentMode),
            packingStatus: l.PackingStatus || '',
            orderTotal: Number(l.TotalAmount || l.Amount || 0),
            itemCount: 0,
            items: [],
          });
        }
        const entry = ordersMap.get(l.OrderId);
        entry.itemCount += 1;
        if (Number(l.TotalAmount || 0) > entry.orderTotal) entry.orderTotal = Number(l.TotalAmount);
        entry.items.push({
          categoryId: l.ProductId,
          productTitle: l.ProductTitle,
          size: l.ProductSize,
          color: l.ProductColor,
          quantity: toInt(l.ProductQuantity) || 1,
          amount: Number(l.Amount || 0),
          ownerEmail: l.ProductOwnerEmailId || '',
        });
      }

      const orders = Array.from(ordersMap.values());
      const paidSpend = orders
        .filter((o) => o.paymentStatus === 'PAID')
        .reduce((s, o) => s + o.orderTotal, 0);
      const completedSpend = orders
        .filter((o) => o.paymentStatus === 'PAID' || o.paymentStatus === 'ACTIVE')
        .reduce((s, o) => s + o.orderTotal, 0);

      return {
        customer: {
          id: account?.id ?? null,
          email: account?.Emailid || addresses[0]?.UserEmailid || '',
          mobile: account?.Mobile || mobile,
          createdAt: account?.Acc_CreateDate || '',
          isActive: account?.IsActive || 'UNKNOWN',
          otpVerified: account?.OTPverified || '',
          name: addresses[0]?.Name || '',
        },
        summary: {
          totalOrders: orders.length,
          paidOrders: orders.filter((o) => o.paymentStatus === 'PAID').length,
          paidSpend,
          completedSpend,
          addressCount: addresses.length,
        },
        addresses: addresses.map((a) => ({
          id: a.id,
          name: a.Name || '',
          houseNo: a.HouseNo || '',
          street: a.Street || '',
          village: a.VillageandTwonship || '',
          city: a.City || '',
          district: a.District || '',
          state: a.State || '',
          country: a.Country || '',
          pincode: a.Pincode || '',
          phone1: a.Phone1 || '',
          isDefault: String(a.DefaultAddress || '').toUpperCase() === 'YES',
        })),
        orders,
      };
    },

    async listPayments(query) {
      const cacheKey = `payments:${JSON.stringify(query || {})}`;
      return cached(cacheKey, async () => {
      const [{ rows, linesByOrder, totalRecords, summary }, sellers] = await Promise.all([
        repo.listPaymentsPaged(query),
        getAllSellersCached(),
      ]);

      const resolveEmail = buildSellerResolver(sellers);
      const sellersByOrder = new Map();
      for (const l of linesByOrder || []) {
        const oid = String(l.OrderId);
        if (!sellersByOrder.has(oid)) sellersByOrder.set(oid, new Set());
        sellersByOrder.get(oid).add(resolveEmail(l.ProductOwnerEmailId) || '(unassigned)');
      }

      return {
        pageIndex: query.pageIndex || 1,
        pageSize: query.pageSize || 20,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / (query.pageSize || 20))),
        summary: {
          totalTransactions: Number(summary.TotalTransactions || 0),
          paidCount: Number(summary.PaidCount || 0),
          paidAmount: Number(summary.PaidAmount || 0),
          legacyActiveCount: Number(summary.LegacyActiveCount || 0),
          legacyActiveAmount: Number(summary.LegacyActiveAmount || 0),
          pendingCount: Number(summary.PendingCount || 0),
          pendingAmount: Number(summary.PendingAmount || 0),
        },
        items: rows.map((r) => ({
          orderId: r.OrderId,
          createdOn: r.CreatedOn,
          paymentStatus: r.PaymentStatus,
          paymentDisplayStatus: formatPaymentDisplayStatus(r.PaymentStatus, r.PaymentMode),
          paymentMode: r.PaymentMode || '',
          message: r.Message || '',
          customerName: r.DeliveryCustomerName || r.CustomerName || 'Customer',
          customerEmail: r.CustomerEmail || '',
          customerPhone: r.CustomerPhone || '',
          itemsSubtotal: Number(r.ItemsSubtotal || 0),
          deliveryCharges: Number(r.DeliveryCharges || 0),
          orderTotal: Number(r.OrderTotal || 0),
          lineCount: Number(r.LineCount || 0),
          sellers: Array.from(sellersByOrder.get(String(r.OrderId)) || []),
        })),
      };
      });
    },

    async getEarnings({ fromDate, toDate, sellerEmail } = {}) {
      const cacheKey = `earnings:${fromDate || ''}:${toDate || ''}:${sellerEmail || ''}`;
      return cached(cacheKey, async () => {
      const [sellers, orderAggs, raw] = await Promise.all([
        getAllSellersCached(),
        getOrderAggregatesCached({ fromDate, toDate }),
        repo.getEarningsBreakdownRaw({ fromDate, toDate, sellerEmail }),
      ]);

      const activeRules = rulesStore.getRules();
      const commPct = Number(activeRules.commissionPercent || 0);
      const resolveEmail = buildSellerResolver(sellers);
      const sellerMap = new Map(sellers.map((s) => [String(s.Emailid || '').toLowerCase(), s]));

      const sellerRowsMap = new Map();
      for (const s of sellers) {
        const key = String(s.Emailid || '').toLowerCase();
        if (sellerEmail && key !== sellerEmail.toLowerCase()) continue;
        sellerRowsMap.set(key, {
          sellerEmail: s.Emailid,
          userName: s.UserName || '',
          activeStatus: s.ActiveStatus || 'INACTIVE',
          totalOrders: 0,
          paidOrders: 0,
          legacyActiveOrders: 0,
          pendingOrders: 0,
          paidUnits: 0,
          paidGrossSales: 0,
          legacyActiveGrossSales: 0,
          pendingGrossSales: 0,
          commissionRate: commPct > 0 ? commPct : null,
          commissionAmount: commPct > 0 ? 0 : null,
          deductions: null,
          netPayable: commPct > 0 ? 0 : null,
          paidOut: null,
        });
      }

      for (const row of orderAggs) {
        const canonical = resolveEmail(row.OwnerKey) || '(unassigned)';
        if (sellerEmail && canonical !== sellerEmail.toLowerCase()) continue;
        if (!sellerRowsMap.has(canonical)) {
          const s = sellerMap.get(canonical);
          sellerRowsMap.set(canonical, {
            sellerEmail: canonical,
            userName: s?.UserName || (canonical === '(unassigned)' ? 'Unassigned / Legacy' : canonical),
            activeStatus: s?.ActiveStatus || 'LEGACY',
            totalOrders: 0,
            paidOrders: 0,
            legacyActiveOrders: 0,
            pendingOrders: 0,
            paidUnits: 0,
            paidGrossSales: 0,
            legacyActiveGrossSales: 0,
            pendingGrossSales: 0,
            commissionRate: commPct > 0 ? commPct : null,
            commissionAmount: commPct > 0 ? 0 : null,
            deductions: null,
            netPayable: commPct > 0 ? 0 : null,
            paidOut: null,
          });
        }
        const entry = sellerRowsMap.get(canonical);
        entry.totalOrders += Number(row.TotalOrders || 0);
        entry.paidOrders += Number(row.PaidOrders || 0);
        entry.legacyActiveOrders += Number(row.LegacyActiveOrders || 0);
        entry.pendingOrders += Number(row.PendingOrders || 0);
        entry.paidUnits += Number(row.PaidUnits || 0);
        entry.paidGrossSales += Number(row.PaidGrossSales || 0);
        entry.legacyActiveGrossSales += Number(row.LegacyActiveGrossSales || 0);
        entry.pendingGrossSales += Number(row.PendingGrossSales || 0);
        if (commPct > 0) {
          entry.commissionAmount = Math.round((entry.paidGrossSales * commPct) / 100 * 100) / 100;
          entry.netPayable = Math.round((entry.paidGrossSales - entry.commissionAmount) * 100) / 100;
        }
      }

      const sellerRows = Array.from(sellerRowsMap.values()).sort(
        (a, b) => b.paidGrossSales - a.paidGrossSales || b.legacyActiveGrossSales - a.legacyActiveGrossSales
      );

      const totals = sellerRows.reduce(
        (acc, r) => {
          acc.paidGrossSales += r.paidGrossSales;
          acc.legacyActiveGrossSales += r.legacyActiveGrossSales;
          acc.pendingGrossSales += r.pendingGrossSales;
          acc.paidOrders += r.paidOrders;
          acc.paidUnits += r.paidUnits;
          if (r.commissionAmount !== null) acc.estimatedCommission = (acc.estimatedCommission || 0) + r.commissionAmount;
          if (r.netPayable !== null) acc.estimatedNetPayable = (acc.estimatedNetPayable || 0) + r.netPayable;
          return acc;
        },
        {
          paidGrossSales: 0,
          legacyActiveGrossSales: 0,
          pendingGrossSales: 0,
          paidOrders: 0,
          paidUnits: 0,
          estimatedCommission: commPct > 0 ? 0 : null,
          estimatedNetPayable: commPct > 0 ? 0 : null,
        }
      );

      return {
        fromDate: fromDate || null,
        toDate: toDate || null,
        commissionPercent: commPct,
        commissionPolicyConfigured: commPct > 0,
        settlementSupported: false,
        policyNote:
          commPct > 0
            ? `Calculated using active ${commPct}% platform commission rule configured in Settings. Actual bank payouts await payout integration.`
            : 'Commission rate is currently set to 0%. Configure your platform commission rate in Settings to preview estimated commission and net seller payables.',
        totals,
        sellers: sellerRows,
        monthly: (raw.monthly || []).map((m) => ({
          month: m.MonthKey,
          sellerEmail: resolveEmail(m.OwnerKey) || '(unassigned)',
          ordersCount: Number(m.OrdersCount || 0),
          units: Number(m.Units || 0),
          paidGrossSales: Number(m.PaidGrossSales || 0),
          legacyActiveSales: Number(m.LegacyActiveSales || 0),
          pendingSales: Number(m.PendingSales || 0),
        })),
        byPaymentMode: (raw.byMode || []).map((m) => ({
          paymentMode: m.PaymentMode,
          paymentStatus: m.PaymentStatus,
          paymentDisplayStatus: formatPaymentDisplayStatus(m.PaymentStatus, m.PaymentMode),
          ordersCount: Number(m.OrdersCount || 0),
          amount: Number(m.LineAmount || 0),
        })),
      };
      });
    },

    async getPromotions() {
      const discounted = await repo.getDiscountedProductsOverview();
      return {
        heroSlides: HOME_HERO_SLIDES,
        promoStrips: HOME_PROMO_STRIPS,
        quickCategories: QUICK_CATEGORIES,
        trustBadges: TRUST_BADGES,
        discountedProducts: discounted.map((d) => ({
          segment: d.Segment,
          categoryId: d.CategoryID,
          productName: d.ProductName || '',
          brandName: d.BrandName || '',
          categoryName: d.CategoryName || '',
          ownerEmail: d.OwnerEmailId || '',
          price: toNum(d.Price),
          discount: toNum(d.Discount),
          finalPrice: toNum(d.FinalPrice),
          totalStock: toInt(d.TotalStock),
          imageUrl: buildProductImagePath(d.CategoryID, 1),
        })),
        cmsSupported: false,
        couponsSupported: false,
        missingTablesNote:
          'Displaying active storefront banners and discounted catalog products. Self-serve coupon code campaigns are not enabled yet.',
      };
    },

    async getReport({ type = 'sales', groupBy = 'day', fromDate, toDate } = {}) {
      let columns = [];
      let rows = [];

      if (type === 'sales') {
        const dash = await this.getDashboard({
          period: groupBy === 'month' ? 'monthly' : groupBy === 'week' ? 'weekly' : 'daily',
          fromDate,
          toDate,
        });
        columns = [
          { key: 'bucket', label: 'Period' },
          { key: 'totalOrders', label: 'Total Orders' },
          { key: 'paidOrders', label: 'Paid Orders' },
          { key: 'paidSales', label: 'Paid Sales (INR)' },
          { key: 'legacyActiveOrders', label: 'Legacy Active Orders' },
          { key: 'legacyActiveSales', label: 'Legacy Active Sales (INR)' },
          { key: 'pendingOrders', label: 'Pending Orders' },
          { key: 'pendingSales', label: 'Pending Value (INR)' },
        ];
        rows = dash.salesTrend;
      } else if (type === 'sellers') {
        const res = await this.listSellers({ pageIndex: 1, pageSize: 100, sortBy: 'sales_desc' });
        columns = [
          { key: 'id', label: 'Seller ID' },
          { key: 'userName', label: 'User Name' },
          { key: 'email', label: 'Email' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'activeStatus', label: 'Status' },
          { key: 'activeProducts', label: 'Active SKUs' },
          { key: 'outOfStock', label: 'Out of Stock SKUs' },
          { key: 'paidOrders', label: 'Paid Orders' },
          { key: 'paidGrossSales', label: 'Paid Gross Sales (INR)' },
          { key: 'legacyActiveGrossSales', label: 'Legacy Active Sales (INR)' },
        ];
        rows = res.items.map((s) => ({
          id: s.id,
          userName: s.userName,
          email: s.email,
          mobile: s.mobile,
          activeStatus: s.activeStatus,
          activeProducts: s.products.active,
          outOfStock: s.products.outOfStock,
          paidOrders: s.orders.paidOrders,
          paidGrossSales: s.orders.paidGrossSales,
          legacyActiveGrossSales: s.orders.legacyActiveGrossSales,
        }));
      } else if (type === 'products') {
        const res = await this.listProducts({ segment: 'all', status: 'all', pageIndex: 1, pageSize: 100, sortBy: 'stock_asc' });
        columns = [
          { key: 'categoryId', label: 'SKU / CategoryID' },
          { key: 'segment', label: 'Segment' },
          { key: 'productName', label: 'Product Name' },
          { key: 'brandName', label: 'Brand' },
          { key: 'ownerEmail', label: 'Seller' },
          { key: 'finalPrice', label: 'Final Price (INR)' },
          { key: 'totalStock', label: 'Total Stock' },
          { key: 'isActive', label: 'IsActive' },
          { key: 'rating', label: 'Avg Rating' },
        ];
        rows = res.items;
      } else if (type === 'categories') {
        const cats = await this.getCategories();
        columns = [
          { key: 'segment', label: 'Segment' },
          { key: 'categoryName', label: 'Category' },
          { key: 'productName', label: 'Product Group' },
          { key: 'totalSkus', label: 'Total SKUs' },
          { key: 'activeSkus', label: 'Active SKUs' },
          { key: 'outOfStockSkus', label: 'Out of Stock SKUs' },
          { key: 'totalStock', label: 'Total Stock Units' },
        ];
        rows = cats.skuGroups;
      } else if (type === 'orders') {
        const res = await this.listOrders({ fromDate, toDate, pageIndex: 1, pageSize: 100 });
        columns = [
          { key: 'orderId', label: 'Order ID' },
          { key: 'createdOn', label: 'Created On' },
          { key: 'customerName', label: 'Customer' },
          { key: 'customerPhone', label: 'Phone' },
          { key: 'lineCount', label: 'Items' },
          { key: 'sellerCount', label: 'Sellers' },
          { key: 'orderTotal', label: 'Order Total (INR)' },
          { key: 'paymentMode', label: 'Payment Mode' },
          { key: 'paymentStatus', label: 'Payment Status' },
          { key: 'packingSummary', label: 'Packing Status' },
        ];
        rows = res.items;
      } else if (type === 'customers') {
        const res = await this.listCustomers({ pageIndex: 1, pageSize: 100, sortBy: 'spend_desc' });
        columns = [
          { key: 'id', label: 'Customer ID' },
          { key: 'name', label: 'Name' },
          { key: 'email', label: 'Email' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'city', label: 'City' },
          { key: 'isActive', label: 'Status' },
          { key: 'totalOrders', label: 'Total Orders' },
          { key: 'paidSpend', label: 'Paid Spend (INR)' },
        ];
        rows = res.items;
      }

      return {
        type,
        groupBy,
        fromDate: fromDate || null,
        toDate: toDate || null,
        columns,
        rows,
        csv: buildCsvText(columns, rows),
      };
    },

    async getNotifications() {
      return cached('notifications', async () => {
      const [signals, bizMap, sellers, prodApprovalMap] = await Promise.all([
        repo.getNotificationsSignalsRaw(),
        getBusinessRegistrationMap(),
        getAllSellersCached(),
        getProductApprovalsMap(),
      ]);
      const alerts = [];

      const pendingProductApprovals = prodApprovalMap.tableSupported
        ? prodApprovalMap.rows.filter(
            (r) => resolveProductApprovalState(r, true).approvalStatus === 'Pending'
          ).length
        : 0;

      if (pendingProductApprovals > 0) {
        alerts.push({
          id: 'pending-product-approvals',
          category: 'product',
          severity: 'warn',
          title: `${pendingProductApprovals} Product Listing(s) Pending Approval`,
          detail: 'Review newly submitted and resubmitted products under Product Management -> Pending Approval.',
          targetModule: 'products',
        });
      }

      const pendingSellerApprovals = bizMap.tableSupported
        ? sellers.filter((s) => {
            const key = String(s.Emailid || '').trim().toLowerCase();
            const biz = bizMap.byEmail.get(key) || null;
            return (
              normalizeApprovalStatus(
                biz?.approvalStatus,
                Boolean(biz),
                bizMap.tableSupported,
                bizMap.hasApprovalColumns
              ) === 'Pending'
            );
          }).length
        : 0;

      if (pendingSellerApprovals > 0) {
        alerts.push({
          id: 'pending-seller-approvals',
          category: 'seller',
          severity: 'warn',
          title: `${pendingSellerApprovals} Seller Business Approval(s) Pending`,
          detail: 'Review Business & Bank details under Seller Management -> Pending Approvals.',
          targetModule: 'sellers',
        });
      }

      if (Number(signals.accountSignals?.InactiveSellers || 0) > 0) {
        alerts.push({
          id: 'inactive-sellers',
          category: 'seller',
          severity: 'warn',
          title: `${signals.accountSignals.InactiveSellers} Inactive Seller Account(s)`,
          detail: 'Seller accounts currently paused or awaiting activation.',
          targetModule: 'sellers',
        });
      }
      if (Number(signals.accountSignals?.UnverifiedCustomers || 0) > 0) {
        alerts.push({
          id: 'unverified-customers',
          category: 'customer',
          severity: 'info',
          title: `${signals.accountSignals.UnverifiedCustomers} Unverified Customer Account(s)`,
          detail: 'Registered buyers who have not completed OTP verification yet.',
          targetModule: 'customers',
        });
      }
      for (const item of signals.lowStockItems || []) {
        const stock = toInt(item.TotalStock);
        alerts.push({
          id: `stock-${item.CategoryID}`,
          category: 'inventory',
          severity: stock <= 0 ? 'bad' : 'warn',
          title: stock <= 0 ? `Out of stock: ${item.ProductName} (${item.CategoryID})` : `Low stock (${stock} left): ${item.ProductName} (${item.CategoryID})`,
          detail: `Category: ${item.Seg} · Seller: ${item.OwnerEmailId || '(unknown)'}`,
          targetModule: 'products',
        });
      }
      for (const ord of signals.recentOrders || []) {
        const needsPack = ord.PaymentStatus === 'PAID' && ord.PackingStatus !== 'Packed';
        const payDisplay = formatPaymentDisplayStatus(ord.PaymentStatus, ord.PaymentMode);
        alerts.push({
          id: `ord-${ord.OrderId}-${ord.PaymentStatus}`,
          category: 'order',
          severity: ord.PaymentStatus === 'Pending' ? 'warn' : needsPack ? 'info' : 'good',
          title: `Order ${ord.OrderId} · ${payDisplay}${needsPack ? ' (Not Packed)' : ''}`,
          detail: `${ord.DeliveryCustomerName || ord.CustomerPhone} · ₹${Number(ord.TotalAmount || ord.Amount || 0).toFixed(0)} · Seller ${ord.ProductOwnerEmailId || '(unassigned)'}`,
          targetModule: 'orders',
        });
      }

      return {
        unreadSupported: false,
        persistentTableNote: 'Live operational alert stream tracking pending orders, unpacked shipments, and low stock items.',
        summary: {
          totalAlerts: alerts.length,
          lowStockCount: (signals.lowStockItems || []).length,
          inactiveSellers: Number(signals.accountSignals?.InactiveSellers || 0),
          unverifiedCustomers: Number(signals.accountSignals?.UnverifiedCustomers || 0),
          pendingSellerApprovals,
          pendingProductApprovals,
        },
        alerts,
      };
      });
    },

    getAdminUsers() {
      const activeRules = rulesStore.getRules();
      return {
        currentOperator: {
          email: env.admin.email || 'admin@philowins.com',
          displayName: activeRules.adminProfile.displayName || 'Philowins Admin',
          title: activeRules.adminProfile.title || 'Marketplace Super Admin',
          department: activeRules.adminProfile.department || 'Marketplace Operations',
          phone: activeRules.adminProfile.phone || '',
          updatedAt: activeRules.adminProfile.updatedAt || null,
          role: 'Super Admin',
          status: 'ACTIVE',
        },
        rbacSupportedInDb: false,
        roles: [
          {
            key: 'super_admin',
            name: 'Super Admin',
            activeToday: true,
            permissions: 'All marketplace modules, platform settings, rules & profile controls',
          },
          {
            key: 'seller_manager',
            name: 'Seller Manager',
            activeToday: false,
            permissions: 'Seller accounts, seller profiles & status controls',
          },
          {
            key: 'product_manager',
            name: 'Product Manager',
            activeToday: false,
            permissions: 'Catalog inspection, stock monitoring, category overview & reviews',
          },
          {
            key: 'order_manager',
            name: 'Order Manager',
            activeToday: false,
            permissions: 'Orders, customer directory & return monitoring',
          },
          {
            key: 'finance_manager',
            name: 'Finance Manager',
            activeToday: false,
            permissions: 'Payments ledger, commissions, seller earnings & settlements',
          },
        ],
        note: 'Primary Super Admin profile is editable above. Multi-user team logins await dedicated team onboarding.',
      };
    },

    async getSellerOptions() {
      return cached('sellerOptions', async () => {
        const [sellers, bizMap] = await Promise.all([
          getAllSellersCached(),
          getBusinessRegistrationMap(),
        ]);
        const items = sellers
          .map((s) => {
            const key = String(s.Emailid || '').trim().toLowerCase();
            const biz = bizMap.byEmail.get(key) || null;
            return {
              id: s.id,
              email: s.Emailid || '',
              userName: s.UserName || '',
              activeStatus: String(s.ActiveStatus || 'INACTIVE').toUpperCase(),
              businessName: biz?.businessName || null,
            };
          })
          .sort((a, b) => (a.userName || a.email).localeCompare(b.userName || b.email));
        return { items };
      }, ADMIN_RAW_TTL_MS);
    },

    async getActivityLogs({ type = 'all', pageIndex = 1, pageSize = 20 } = {}) {
      const cacheKey = `activityLogs:${type}:${pageIndex}:${pageSize}`;
      return cached(cacheKey, async () => {
      const recentDash = await getRawDashboardDailyCached();
      const rules = rulesStore.getRules();

      let timeline = [
        ...(rules.recentChanges || []).map((c) => ({
          id: c.id,
          type: 'POLICY',
          actor: c.actor,
          action: c.action,
          timestamp: c.timestamp,
        })),
        ...(recentDash.recentOrders || []).map((o) => {
          const payDisplay = formatPaymentDisplayStatus(o.PaymentStatus, o.PaymentMode);
          return {
            id: `order-${o.OrderId}`,
            type: 'ORDER',
            actor: o.DeliveryCustomerName || o.CustomerPhone || 'Customer',
            action: `Order #${o.OrderId} · ${payDisplay}${payDisplay === 'COD' ? '' : ` (${o.PaymentMode || 'N/A'})`} · ₹${Number(o.OrderTotal || 0).toFixed(0)}`,
            timestamp: o.CreatedOn,
          };
        }),
        ...(recentDash.recentSellers || []).map((s) => ({
          id: `seller-${s.id}`,
          type: 'SELLER',
          actor: s.Actor,
          action: `Seller account registered (${s.Status})`,
          timestamp: s.Timestamp,
        })),
        ...(recentDash.recentCustomers || []).map((c) => ({
          id: `customer-${c.id}`,
          type: 'CUSTOMER',
          actor: c.Title || c.Actor,
          action: `Customer signed up (${c.Status})`,
          timestamp: c.Timestamp,
        })),
        ...(recentDash.recentRatings || []).map((r) => ({
          id: `rating-${r.Id}`,
          type: 'RATING',
          actor: r.ReviewCustomerEmailid || 'Buyer',
          action: `${r.RatingValue}★ review on ${r.ProductId}`,
          timestamp: r.CreatedDate,
        })),
      ].sort((a, b) => parseTimestamp(b.timestamp) - parseTimestamp(a.timestamp));

      const normType = String(type || 'all').toLowerCase();
      if (normType !== 'all') {
        timeline = timeline.filter((item) => item.type.toLowerCase() === normType);
      }

      const totalRecords = timeline.length;
      const start = (pageIndex - 1) * pageSize;
      return {
        type: normType,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items: timeline.slice(start, start + pageSize),
      };
      });
    },

    async unsupportedFeature(feature, reason) {
      throw new NotImplementedFeatureError(feature, reason);
    },

    clearCache: clearAdminCache,
  };
}

module.exports = {
  createAdminService,
  adminService: createAdminService(),
};
