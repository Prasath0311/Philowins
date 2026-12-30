const { AppError, NotImplementedFeatureError } = require('../utils/errors');
const { signAuthToken } = require('../utils/jwt');
const { resolveSellerApprovalState } = require('../utils/sellerBusiness');
const { resolveProductApprovalState, canActivateProductForApprovalState } = require('../utils/productApproval');
const { SEGMENT_CONFIG, resolveSegmentByCategoryId, resolveSegmentByName } = require('../utils/categoryPrefix');
const {
  buildProductImagePath,
  buildSellerProfilePhotoPath,
  detectImageMime,
} = require('../utils/imageMime');
const productsRepository = require('../repositories/products.repository');
const sellerRepository = require('../repositories/seller.repository');
const { productsService } = require('./products.service');
const { normalizeOrderRow } = require('./orders.service');

const ALL_SEGMENTS = ['womens', 'mens', 'girls', 'boys', 'electronics'];

function buildImageUrl(categoryId) {
  return buildProductImagePath(categoryId, 1);
}

function formatSellerPhotoState(sellerId, photoResult) {
  const tableSupported =
    photoResult && typeof photoResult === 'object' && 'tableSupported' in photoResult
      ? Boolean(photoResult.tableSupported)
      : true;
  const record =
    photoResult && typeof photoResult === 'object' && 'record' in photoResult
      ? photoResult.record
      : photoResult || null;
  const hasProfilePhoto = Boolean(record && Number(record.ByteSize ?? 1) > 0);
  const profilePhotoUpdatedAt = record?.UpdatedOn
    ? new Date(record.UpdatedOn).toISOString()
    : null;
  const profilePhotoUrl =
    hasProfilePhoto && sellerId
      ? buildSellerProfilePhotoPath(sellerId, profilePhotoUpdatedAt)
      : null;
  return {
    photoTableSupported: tableSupported,
    hasProfilePhoto,
    profilePhotoUrl,
    profilePhotoUpdatedAt,
    profilePhotoFileName: hasProfilePhoto ? record?.FileName || null : null,
    profilePhotoContentType: hasProfilePhoto ? record?.ContentType || null : null,
  };
}

function sanitizeUploadFileName(rawName) {
  if (!rawName) return null;
  const base = String(rawName).replace(/\\/g, '/').split('/').pop() || '';
  const cleaned = base.replace(/[\r\n\t\x00-\x1f]+/g, ' ').trim().slice(0, 255);
  return cleaned || null;
}

function toIntOrZero(val) {
  const parsed = Number.parseInt(String(val ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseSortableTimestamp(dateStr) {
  if (!dateStr) return 0;
  const raw = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(raw)) {
    const isoParsed = Date.parse(raw.replace(/\s+/, 'T'));
    if (Number.isFinite(isoParsed)) return isoParsed;
  }
  const normalizedMeridiem = raw
    .replace(/\s+/g, ' ')
    .replace(/(\d)(AM|PM)\b/i, '$1 $2');
  const parsed = Date.parse(normalizedMeridiem);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeSellerProductRow(row, segment) {
  const isElec = segment === 'electronics';
  const stockBySize = isElec
    ? null
    : {
        XS: toIntOrZero(row.StockQuantityForXSMALL),
        S: toIntOrZero(row.StockQuantityForSMALL),
        M: toIntOrZero(row.StockQuantityForMEDIUM),
        L: toIntOrZero(row.StockQuantityForLARGE),
        XL: toIntOrZero(row.StockQuantityForXTRALARGE),
        XXL: toIntOrZero(row.StockQuantityFor2EXTRALARGE),
        XXXL: toIntOrZero(row.StockQuantityFor3EXTRALARGE),
        XXXXL: toIntOrZero(row.StockQuantityFor4EXTRALARGE),
      };

  const sizeFlags = isElec
    ? null
    : {
        XS: row.XSSize || '',
        S: row.SSize || '',
        M: row.MSize || '',
        L: row.LSize || '',
        XL: row.XLSize || '',
        XXL: row.XXLSize || '',
        XXXL: row.XXXLSize || '',
        XXXXL: row.XXXXLSize || '',
      };

  const explicitStock = Number.parseInt(String(row.ComputedTotalStock ?? row.TotalStock ?? ''), 10);
  const summedSizeStock = stockBySize
    ? Object.values(stockBySize).reduce((acc, qty) => acc + qty, 0)
    : 0;
  const totalStock = Number.isFinite(explicitStock) ? explicitStock : summedSizeStock;
  const rawStockBySize = isElec
    ? null
    : {
        XS: row.StockQuantityForXSMALL != null ? String(row.StockQuantityForXSMALL).trim() : '',
        S: row.StockQuantityForSMALL != null ? String(row.StockQuantityForSMALL).trim() : '',
        M: row.StockQuantityForMEDIUM != null ? String(row.StockQuantityForMEDIUM).trim() : '',
        L: row.StockQuantityForLARGE != null ? String(row.StockQuantityForLARGE).trim() : '',
        XL: row.StockQuantityForXTRALARGE != null ? String(row.StockQuantityForXTRALARGE).trim() : '',
        XXL: row.StockQuantityFor2EXTRALARGE != null ? String(row.StockQuantityFor2EXTRALARGE).trim() : '',
        XXXL: row.StockQuantityFor3EXTRALARGE != null ? String(row.StockQuantityFor3EXTRALARGE).trim() : '',
        XXXXL: row.StockQuantityFor4EXTRALARGE != null ? String(row.StockQuantityFor4EXTRALARGE).trim() : '',
      };

  return {
    segment,
    categoryId: row.CategoryID,
    productId: row.ProductID || row.CategoryID || '',
    productName: row.ProductName || '',
    brandName: row.BrandName || '',
    categoryName: row.CategoryName || row.CategotyType || '',
    categoryType: row.CategotyType || row.CategoryName || '',
    material: row.Material || '',
    color: row.Color || '',
    size: row.Size || '',
    pattern: row.Pattern || '',
    style: row.Style || row.ProductType || '',
    price: Number.parseFloat(row.Price || row.MRPPrice || '0') || 0,
    mrpPrice: Number.parseFloat(row.MRPPrice || row.Price || '0') || 0,
    discount: Number.parseFloat(row.Discount || '0') || 0,
    finalPrice: Number.parseFloat(row.FinalPrice || '0') || 0,
    isAvailable: row.IsAvailable ?? '',
    dateAdded: row.DateAdded || row.CreatedDate || '',
    createdDate: row.CreatedDate || row.DateAdded || '',
    description: row.Description || '',
    isActive: row.IsActive ?? '',
    gender: row.Gender || '',
    fitType: row.FitType || '',
    pantLength: row.PantLength || '',
    sleeveType: row.Sleevetype || '',
    neckStyle: row.Neckstyle || '',
    closureType: row.Closuretype || '',
    ownerEmail: row.OwnerEmailId || row.OwnerEmailID || '',
    manufacturer: row.Manufacturer || '',
    packer: row.Packer || '',
    itemWeight: row.ItemWeight || '',
    includedComponents: row.IncludedComponents || row.BoxContents || '',
    genericName: row.GenericName || row.ProductList || '',
    rank: row.Rank != null ? String(row.Rank) : '',
    sizeFlags,
    stockBySize,
    rawStockBySize,
    totalStock,
    modelNumber: row.ModelNumber || '',
    modelName: row.ModelName || '',
    boxContents: row.BoxContents || '',
    ageRange: row.AgeRange || '',
    country: row.Country || '',
    numberOfItems: row.NumberofItems != null ? String(row.NumberofItems) : '',
    globalTradeIdentificationNumber: row.GlobalTradeIdentificationNumber || '',
    importerContactInformation: row.ImporterContactInformation || '',
    manufacturerContactInformation: row.ManufacturerContactInformation || '',
    packerContactInformation: row.PackerContactInformation || '',
    itemTypeName: row.ItemTypeName || '',
    warranty: row.WarrantyDescription || '',
    warrantyDescription: row.WarrantyDescription || '',
    headphonesEarPlacement: row.HeadphonesEarPlacement || '',
    headphoneFormFactor: row.HeadphoneFormFactor || '',
    earpieceShape: row.EarpieceShape || '',
    controlType: row.ControlType || '',
    controlMethod: row.ControlMethod || '',
    batteryCharge: row.BatteryCharge || '',
    batteryAverage: row.BatteryAverage || '',
    impedanceUnitOfMeasure: row.ImpedanceUnitofMeasure || '',
    noiseControl: row.NoiseControl || '',
    frequencyRange: row.FrequencyRange || '',
    audioDriverType: row.AudioDriverType || '',
    audioDriverSize: row.AudioDriverSize || '',
    headphoneJack: row.HeadphoneJack || '',
    networkConnectivityTechnology: row.NetworkConnectivityTechnology || '',
    wirelessTechnologyType: row.WirelessTechnologyType || '',
    bluetoothRange: row.BluetoothRange || '',
    bluetoothVersion: row.BluetoothVersion || '',
    normalizeProductName: row.NormalizeProductName || '',
    productList: row.ProductList || '',
    productType: row.ProductType || '',
    soundMode: row.SoundMode || '',
    outputPower: row.OutputPower || '',
    loudSpeakerFrequencyRange: row.LoudSpeakerFrequencyRange || '',
    imageUrl: buildImageUrl(row.CategoryID),
  };
}

function createSellerService({
  sellerRepo = sellerRepository,
  prodRepo = productsRepository,
  prodService = null,
} = {}) {
  const activeProdService = prodService || (sellerRepo === sellerRepository ? productsService : null);
  const sortCombinedProducts = (list, sortBy = 'newest') => {
    list.sort((a, b) => {
      if (sortBy === 'price_asc') return (a.finalPrice || 0) - (b.finalPrice || 0);
      if (sortBy === 'price_desc') return (b.finalPrice || 0) - (a.finalPrice || 0);
      if (sortBy === 'stock_asc') return (a.totalStock || 0) - (b.totalStock || 0);
      if (sortBy === 'stock_desc') return (b.totalStock || 0) - (a.totalStock || 0);
      if (sortBy === 'name_asc') return String(a.productName || '').localeCompare(String(b.productName || ''));
      const tsDiff = parseSortableTimestamp(b.dateAdded) - parseSortableTimestamp(a.dateAdded);
      if (sortBy === 'oldest') {
        if (tsDiff !== 0) return -tsDiff;
        return String(a.categoryId).localeCompare(String(b.categoryId));
      }
      if (tsDiff !== 0) return tsDiff;
      return String(b.categoryId).localeCompare(String(a.categoryId));
    });
    return list;
  };

  const assertSellerApproved = async (ownerEmail) => {
    if (typeof sellerRepo.getBusinessRegistrationByEmail !== 'function') {
      return null;
    }
    const regResult = await sellerRepo.getBusinessRegistrationByEmail(ownerEmail);
    const state = resolveSellerApprovalState(regResult);
    if (!state.tableSupported) {
      return state;
    }
    if (state.approvalStatus === 'Approved') {
      return state;
    }
    if (state.approvalStatus === 'NOT_SUBMITTED') {
      throw new AppError(
        'Please complete your section-by-section Business Registration before accessing Seller Hub.',
        403,
        'BUSINESS_REGISTRATION_REQUIRED',
        { approvalStatus: 'NOT_SUBMITTED', rejectionReason: null }
      );
    }
    if (state.approvalStatus === 'Rejected') {
      throw new AppError(
        state.rejectionReason
          ? `Business Registration rejected: ${state.rejectionReason}`
          : 'Your Business Registration was rejected. Please update your details and re-submit.',
        403,
        'SELLER_NOT_APPROVED',
        { approvalStatus: 'Rejected', rejectionReason: state.rejectionReason }
      );
    }
    throw new AppError(
      state.approvalStatus === 'Suspended'
        ? 'Your seller business account is currently suspended. Contact Admin.'
        : 'Your Business Registration is awaiting Admin approval.',
      403,
      'SELLER_NOT_APPROVED',
      { approvalStatus: state.approvalStatus, rejectionReason: state.rejectionReason }
    );
  };

  return {
    async getDashboard(ownerEmail, dateStr, opts = {}) {
      if (!opts.skipApprovalCheck) {
        await assertSellerApproved(ownerEmail);
      }
      const targetDate = dateStr || new Date().toISOString().slice(0, 10);
      const raw = await sellerRepo.getSellerDashboardData(ownerEmail, targetDate);

      // Compensate confirmed bug in SP_GetActiveProductCountsforSeller:
      // MaleCount actually holds MaleKids count and MaleKidsCount holds Mens count.
      const rc = raw.rawProductCounts || {};
      const activeCounts = {
        womens: Number(rc.WomensCount || 0),
        mens: Number(rc.MaleKidsCount || 0),
        femaleKids: Number(rc.FemaleKidsCount || 0),
        maleKids: Number(rc.MaleCount || 0),
        electronics: Number(raw.electronicsTotalCount || 0),
      };
      activeCounts.total =
        activeCounts.womens +
        activeCounts.mens +
        activeCounts.femaleKids +
        activeCounts.maleKids +
        activeCounts.electronics;

      return {
        date: targetDate,
        kpis: {
          totalSales: Number(raw.summary.TotalSales ?? raw.totalSales ?? 0),
          totalOrders: Number(raw.summary.TotalOrders ?? raw.paidOrders ?? 0),
          dailySales: Number(raw.summary.DailySales ?? raw.dailySales ?? 0),
          dailyOrders: Number(raw.summary.DailyOrders ?? raw.todayPaidOrders ?? 0),
          pendingOrders: raw.pendingOrders,
          notPackedOrders: raw.notPackedOrders,
          todayProductsSold: raw.todayProductsSold,
          refunds: 0,
          returns: 0,
        },
        activeProducts: activeCounts,
        orderStatusChart: (raw.chart || []).map((c) => ({
          status: c.PaymentStatus || 'Unknown',
          count: Number(c.Total || 0),
        })),
      };
    },

    async listProducts(
      ownerEmail,
      {
        segment = 'all',
        status = 'active',
        approvalStatus = 'all',
        date,
        search,
        q,
        categoryName,
        brandName,
        stockStatus = 'all',
        minPrice,
        maxPrice,
        sortBy = 'newest',
        pageIndex = 1,
        pageSize = 20,
      },
      opts = {}
    ) {
      if (!opts.skipApprovalCheck) {
        await assertSellerApproved(ownerEmail);
      }
      const normalizedApproval = String(approvalStatus || 'all').trim().toLowerCase();
      const normalizedSegment = String(segment || 'all').trim().toLowerCase();
      const searchText = String(search ?? q ?? '').trim();
      const hasExtraFilters = Boolean(
        categoryName ||
          brandName ||
          (stockStatus && stockStatus !== 'all') ||
          minPrice !== undefined ||
          maxPrice !== undefined ||
          (sortBy && sortBy !== 'newest')
      );
      const extraFilters = hasExtraFilters
        ? { categoryName, brandName, stockStatus, minPrice, maxPrice, sortBy }
        : undefined;

      const approvalOwnerRes =
        typeof sellerRepo.getProductApprovalsByOwner === 'function'
          ? await sellerRepo.getProductApprovalsByOwner(ownerEmail)
          : { tableSupported: false, byCategoryId: new Map() };
      const approvalTableSupported = Boolean(approvalOwnerRes?.tableSupported);
      const approvalMap = approvalOwnerRes?.byCategoryId instanceof Map
        ? approvalOwnerRes.byCategoryId
        : new Map();

      const approvalSummary = { pending: 0, approved: 0, rejected: 0, suspended: 0 };
      if (approvalTableSupported) {
        for (const rec of approvalMap.values()) {
          const st = resolveProductApprovalState(rec, true).approvalStatus;
          if (st === 'Pending') approvalSummary.pending += 1;
          else if (st === 'Approved') approvalSummary.approved += 1;
          else if (st === 'Rejected') approvalSummary.rejected += 1;
          else if (st === 'Suspended') approvalSummary.suspended += 1;
        }
      }

      const enrichApproval = (item) => {
        const key = String(item.categoryId || '').trim().toUpperCase();
        const approvalState = resolveProductApprovalState(approvalMap.get(key) || null, approvalTableSupported);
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

      if (normalizedApproval !== 'all' && !approvalTableSupported && normalizedApproval !== 'approved') {
        return {
          segment: normalizedSegment || 'all',
          status,
          approvalStatus: normalizedApproval,
          approvalTableSupported: false,
          approvalSummary,
          date: date || null,
          search: searchText || null,
          sortBy,
          stockStatus,
          pageIndex,
          pageSize,
          totalRecords: 0,
          totalPages: 1,
          segmentCounts: { womens: 0, mens: 0, girls: 0, boys: 0, electronics: 0 },
          items: [],
        };
      }

      const filterByApprovalActive = normalizedApproval !== 'all';
      const effectiveStatus =
        filterByApprovalActive && normalizedApproval !== 'approved' ? 'all' : status;

      if (normalizedSegment === 'all' || (filterByApprovalActive && approvalTableSupported)) {
        const fetchLimit = filterByApprovalActive ? 2000 : Math.min(pageIndex * pageSize, 2000);
        let segmentCounts = {};
        let totalRecords = 0;
        const combined = [];
        const seenKeys = new Set();

        if (normalizedSegment !== 'all') {
          const singleCfg = resolveSegmentByName(normalizedSegment);
          if (!singleCfg) {
            throw new AppError(`Invalid seller segment "${segment}".`, 400, 'INVALID_SEGMENT');
          }
          const singleRes = await sellerRepo.listSellerProductsPaged(
            ownerEmail,
            singleCfg,
            1,
            fetchLimit,
            date,
            effectiveStatus,
            searchText,
            extraFilters
          );
          for (const row of singleRes.rows || []) {
            const normalized = enrichApproval(normalizeSellerProductRow(row, singleCfg.segment));
            const dedupeKey = `${singleCfg.segment}_${normalized.categoryId}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              combined.push(normalized);
            }
          }
        } else if (typeof sellerRepo.listAllMainProductsPaged === 'function') {
          const [mainRes, elecRes] = await Promise.all([
            sellerRepo.listAllMainProductsPaged(ownerEmail, {
              status: effectiveStatus,
              date,
              search: searchText,
              categoryName,
              brandName,
              stockStatus,
              minPrice,
              maxPrice,
              sortBy,
              fetchLimit,
            }),
            sellerRepo.listSellerProductsPaged(
              ownerEmail,
              SEGMENT_CONFIG.electronics,
              1,
              fetchLimit,
              date,
              effectiveStatus,
              searchText,
              extraFilters || {}
            ),
          ]);

          segmentCounts = {
            ...mainRes.segmentCounts,
            electronics: Number(elecRes.totalRecords || 0),
          };
          totalRecords =
            segmentCounts.womens +
            segmentCounts.mens +
            segmentCounts.girls +
            segmentCounts.boys +
            segmentCounts.electronics;

          for (const row of mainRes.rows || []) {
            const segKey = row.SegKey || 'womens';
            const normalized = enrichApproval(normalizeSellerProductRow(row, segKey));
            const dedupeKey = `${segKey}_${normalized.categoryId}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              combined.push(normalized);
            }
          }
          for (const row of elecRes.rows || []) {
            const normalized = enrichApproval(normalizeSellerProductRow(row, 'electronics'));
            const dedupeKey = `electronics_${normalized.categoryId}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              combined.push(normalized);
            }
          }
        } else {
          const perSegmentResults = await Promise.all(
            ALL_SEGMENTS.map(async (segKey) => {
              const cfg = SEGMENT_CONFIG[segKey];
              const res = await sellerRepo.listSellerProductsPaged(
                ownerEmail,
                cfg,
                1,
                fetchLimit,
                date,
                effectiveStatus,
                searchText,
                extraFilters
              );
              return { segKey, rows: res.rows || [], totalRecords: Number(res.totalRecords || 0) };
            })
          );

          for (const res of perSegmentResults) {
            segmentCounts[res.segKey] = res.totalRecords;
            totalRecords += res.totalRecords;
            for (const row of res.rows) {
              const normalized = enrichApproval(normalizeSellerProductRow(row, res.segKey));
              const dedupeKey = `${res.segKey}_${normalized.categoryId}`;
              if (!seenKeys.has(dedupeKey)) {
                seenKeys.add(dedupeKey);
                combined.push(normalized);
              }
            }
          }
        }

        const filteredList = filterByApprovalActive
          ? combined.filter((it) => String(it.approvalStatus || '').toLowerCase() === normalizedApproval)
          : combined;

        if (filterByApprovalActive) {
          const filteredCounts = { womens: 0, mens: 0, girls: 0, boys: 0, electronics: 0 };
          for (const it of filteredList) {
            if (it.segment && filteredCounts[it.segment] !== undefined) {
              filteredCounts[it.segment] += 1;
            }
          }
          segmentCounts = filteredCounts;
          totalRecords = filteredList.length;
        }

        sortCombinedProducts(filteredList, sortBy);

        const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
        const start = (pageIndex - 1) * pageSize;
        const pageItems = filteredList.slice(start, start + pageSize);
        activeProdService?.prewarmSlotOneImages?.(pageItems.map((i) => i.categoryId));

        return {
          segment: normalizedSegment || 'all',
          status: effectiveStatus,
          approvalStatus: normalizedApproval,
          approvalTableSupported,
          approvalSummary,
          date: date || null,
          search: searchText || null,
          sortBy,
          stockStatus,
          pageIndex,
          pageSize,
          totalRecords,
          totalPages,
          segmentCounts,
          items: pageItems,
        };
      }

      const cfg = resolveSegmentByName(normalizedSegment);
      if (!cfg) {
        throw new AppError(`Invalid seller segment "${segment}".`, 400, 'INVALID_SEGMENT');
      }

      const { rows, totalRecords } = await sellerRepo.listSellerProductsPaged(
        ownerEmail,
        cfg,
        pageIndex,
        pageSize,
        date,
        status,
        searchText,
        extraFilters
      );

      const seenSeg = new Set();
      const dedupedItems = [];
      for (const row of rows || []) {
        const item = enrichApproval(normalizeSellerProductRow(row, cfg.segment));
        if (!seenSeg.has(item.categoryId)) {
          seenSeg.add(item.categoryId);
          dedupedItems.push(item);
        }
      }

      activeProdService?.prewarmSlotOneImages?.(dedupedItems.map((i) => i.categoryId));

      return {
        segment: cfg.segment,
        status,
        approvalStatus: normalizedApproval,
        approvalTableSupported,
        approvalSummary,
        date: date || null,
        search: searchText || null,
        sortBy,
        stockStatus,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items: dedupedItems,
      };
    },

    async getProductDetail(ownerEmail, categoryId) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const [row, approvalRes] = await Promise.all([
        sellerRepo.getSellerProductDetailRaw
          ? sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
          : prodRepo.getProductDetailRaw(cfg, categoryId),
        typeof sellerRepo.getProductApprovalByCategoryId === 'function'
          ? sellerRepo.getProductApprovalByCategoryId(categoryId)
          : Promise.resolve({ tableSupported: false, record: null }),
      ]);

      if (!row) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = row.OwnerEmailId || row.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      const imageSlots = [];
      for (let slot = 1; slot <= 5; slot += 1) {
        const present = row[`hasImg${slot}`] || row[`img${slot}`] || row[`Img${slot}`];
        if (present) {
          imageSlots.push({
            slot,
            imageUrl: buildProductImagePath(categoryId, slot),
          });
        }
      }

      const approvalState = resolveProductApprovalState(
        approvalRes?.record || null,
        Boolean(approvalRes?.tableSupported)
      );

      return {
        ...normalizeSellerProductRow(row, cfg.segment),
        approvalStatus: approvalState.approvalStatus,
        submissionType: approvalState.submissionType,
        rejectionReason: approvalState.rejectionReason,
        submittedDate: approvalState.submittedDate,
        reviewedBy: approvalState.reviewedBy,
        reviewedDate: approvalState.reviewedDate,
        approvalTableSupported: approvalState.approvalTableSupported,
        imageSlots,
      };
    },

    async createProduct(ownerEmail, payload) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByName(payload.segment);
      if (!cfg) {
        throw new AppError('Invalid product segment.', 400, 'INVALID_SEGMENT');
      }

      const approvalTableSupported =
        typeof sellerRepo.isProductApprovalTableSupported === 'function'
          ? await sellerRepo.isProductApprovalTableSupported()
          : false;
      const effectivePayload = approvalTableSupported
        ? { ...payload, isActive: 'No' }
        : payload;

      const categoryId =
        cfg.segment === 'electronics'
          ? await sellerRepo.createElectronicsProduct(ownerEmail, effectivePayload)
          : await sellerRepo.createApparelProduct(cfg, ownerEmail, effectivePayload);

      let approvalState = resolveProductApprovalState(null, approvalTableSupported);
      if (approvalTableSupported && typeof sellerRepo.upsertProductApprovalSubmission === 'function') {
        const subRes = await sellerRepo.upsertProductApprovalSubmission({
          categoryId,
          segment: cfg.segment,
          sellerEmail: ownerEmail,
          submissionType: 'New',
        });
        if (subRes?.tableSupported) {
          approvalState = resolveProductApprovalState(subRes.record, true);
        }
      }

      activeProdService?.invalidateProductImageCache?.(categoryId);
      activeProdService?.invalidateHomeCache?.();
      return {
        categoryId,
        segment: cfg.segment,
        isActive: approvalTableSupported ? 'No' : (effectivePayload.isActive || ''),
        approvalStatus: approvalState.approvalStatus,
        submissionType: approvalState.submissionType,
        approvalTableSupported: approvalState.approvalTableSupported,
        message: approvalTableSupported
          ? 'Product submitted for Admin approval. Upload up to 5 images using PUT /api/v1/seller/products/:categoryId/images/:slot.'
          : 'Product created. Upload up to 5 images using PUT /api/v1/seller/products/:categoryId/images/:slot.',
      };
    },

    async updateProduct(ownerEmail, categoryId, patch) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const approvalRes =
        typeof sellerRepo.getProductApprovalByCategoryId === 'function'
          ? await sellerRepo.getProductApprovalByCategoryId(categoryId)
          : { tableSupported: false, record: null };
      const currentApproval = resolveProductApprovalState(
        approvalRes?.record || null,
        Boolean(approvalRes?.tableSupported)
      );

      const isElec = cfg.segment === 'electronics';
      const normalizedPatch = { ...patch };
      const resubmitRequested = Boolean(normalizedPatch.resubmit);
      if ('resubmit' in normalizedPatch) {
        delete normalizedPatch.resubmit;
      }

      if (normalizedPatch.isActive === 'Yes' && !canActivateProductForApprovalState(currentApproval)) {
        throw new AppError(
          currentApproval.approvalStatus === 'Rejected'
            ? 'Rejected products cannot be set Active directly. Save updates to resubmit for Admin approval.'
            : 'This product is awaiting Admin approval and cannot be set Active yet.',
          403,
          'PRODUCT_NOT_APPROVED',
          {
            approvalStatus: currentApproval.approvalStatus,
            rejectionReason: currentApproval.rejectionReason,
          }
        );
      }

      if (
        currentApproval.approvalTableSupported &&
        currentApproval.approvalStatus !== 'Approved' &&
        ('isActive' in normalizedPatch || currentApproval.approvalStatus === 'Rejected')
      ) {
        normalizedPatch.isActive = 'No';
      }

      if (!isElec && normalizedPatch.price !== undefined && normalizedPatch.price !== '' && normalizedPatch.finalPrice === undefined && normalizedPatch.discount !== undefined) {
        const mrp = Number(normalizedPatch.price);
        const disc = Number(normalizedPatch.discount || 0);
        if (mrp > 0 && disc >= 0 && disc <= 95) {
          normalizedPatch.finalPrice = Math.round(mrp * (1 - disc / 100) * 100) / 100;
        }
      }
      if (isElec) {
        const mrpInput = normalizedPatch.mrpPrice !== undefined && normalizedPatch.mrpPrice !== ''
          ? normalizedPatch.mrpPrice
          : normalizedPatch.price;
        if (mrpInput !== undefined && mrpInput !== '') {
          normalizedPatch.mrpPrice = mrpInput;
          if (normalizedPatch.finalPrice === undefined && normalizedPatch.discount !== undefined) {
            const mrp = Number(mrpInput);
            const disc = Number(normalizedPatch.discount || 0);
            if (mrp > 0 && disc >= 0 && disc <= 95) {
              normalizedPatch.finalPrice = Math.round(mrp * (1 - disc / 100) * 100) / 100;
            }
          }
        }
      }

      if (Object.keys(normalizedPatch).length > 0) {
        const updated = isElec
          ? await sellerRepo.updateElectronicsProduct(ownerEmail, categoryId, normalizedPatch)
          : await sellerRepo.updateApparelProduct(cfg, ownerEmail, categoryId, normalizedPatch);

        if (!updated) {
          throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
        }
      } else if (resubmitRequested && sellerRepo.getSellerProductDetailRaw) {
        const existingRow = await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId);
        if (!existingRow) {
          throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
        }
      }

      if (
        currentApproval.approvalTableSupported &&
        (currentApproval.approvalStatus === 'Rejected' ||
          (resubmitRequested && currentApproval.approvalStatus !== 'Approved')) &&
        typeof sellerRepo.upsertProductApprovalSubmission === 'function'
      ) {
        await sellerRepo.upsertProductApprovalSubmission({
          categoryId,
          segment: cfg.segment,
          sellerEmail: ownerEmail,
          submissionType: 'Resubmitted',
        });
        await sellerRepo.setSellerProductActive(cfg, ownerEmail, categoryId, 'No');
      }

      activeProdService?.invalidateProductImageCache?.(categoryId);
      activeProdService?.invalidateHomeCache?.();
      return this.getProductDetail(ownerEmail, categoryId).catch(() => ({
        categoryId,
        segment: cfg.segment,
        updated: true,
      }));
    },

    async toggleProductStatus(ownerEmail, categoryId, isActive) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      if (isActive === 'Yes' && typeof sellerRepo.getProductApprovalByCategoryId === 'function') {
        const approvalRes = await sellerRepo.getProductApprovalByCategoryId(categoryId);
        const approvalState = resolveProductApprovalState(
          approvalRes?.record || null,
          Boolean(approvalRes?.tableSupported)
        );
        if (!canActivateProductForApprovalState(approvalState)) {
          throw new AppError(
            approvalState.approvalStatus === 'Rejected'
              ? 'Rejected products cannot be activated. Update the product and resubmit for Admin approval.'
              : approvalState.approvalStatus === 'Suspended'
                ? 'This product was suspended by Admin and cannot be self-activated.'
                : 'This product is pending Admin approval and cannot be activated yet.',
            403,
            'PRODUCT_NOT_APPROVED',
            {
              approvalStatus: approvalState.approvalStatus,
              rejectionReason: approvalState.rejectionReason,
            }
          );
        }
      }

      const updated = await sellerRepo.setSellerProductActive(cfg, ownerEmail, categoryId, isActive);
      if (!updated) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      activeProdService?.invalidateProductImageCache?.(categoryId);
      activeProdService?.invalidateHomeCache?.();
      return { categoryId, segment: cfg.segment, isActive };
    },

    async deleteProduct(ownerEmail, categoryId) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const res = await sellerRepo.deleteSellerProduct(cfg, ownerEmail, categoryId);
      if (!res) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      if (typeof sellerRepo.deleteProductApprovalByCategoryId === 'function') {
        await sellerRepo.deleteProductApprovalByCategoryId(categoryId);
      }

      activeProdService?.invalidateProductImageCache?.(categoryId);
      activeProdService?.invalidateHomeCache?.();
      return {
        categoryId,
        segment: cfg.segment,
        deleted: true,
        mode: res.mode,
      };
    },

    async uploadImage(ownerEmail, categoryId, slot, fileBuffer) {
      await assertSellerApproved(ownerEmail);
      if (!fileBuffer || !fileBuffer.length) {
        throw new AppError('Image file is required.', 400, 'IMAGE_REQUIRED');
      }

      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const detail = sellerRepo.getSellerProductDetailRaw
        ? await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
        : await prodRepo.getProductDetailRaw(cfg, categoryId);
      if (!detail) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = detail.OwnerEmailId || detail.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      await sellerRepo.uploadProductImageSlot(cfg, categoryId, slot, fileBuffer);
      productsService.invalidateProductImageCache(categoryId, slot);
      return {
        categoryId,
        slot,
        imageUrl: buildProductImagePath(categoryId, slot),
      };
    },

    async removeImage(ownerEmail, categoryId, slot) {
      await assertSellerApproved(ownerEmail);
      const cfg = resolveSegmentByCategoryId(categoryId);
      if (!cfg) {
        throw new AppError('Invalid CategoryID prefix.', 400, 'INVALID_CATEGORY_ID');
      }

      const detail = sellerRepo.getSellerProductDetailRaw
        ? await sellerRepo.getSellerProductDetailRaw(cfg, ownerEmail, categoryId)
        : await prodRepo.getProductDetailRaw(cfg, categoryId);
      if (!detail) {
        throw new AppError(`Product "${categoryId}" not found.`, 404, 'PRODUCT_NOT_FOUND');
      }

      const productOwner = detail.OwnerEmailId || detail.OwnerEmailID || '';
      if (
        productOwner &&
        productOwner.toLowerCase() !== ownerEmail.toLowerCase() &&
        productOwner.toLowerCase() !== ownerEmail.slice(0, 25).toLowerCase()
      ) {
        throw new AppError('You do not own this product.', 403, 'FORBIDDEN');
      }

      await sellerRepo.clearProductImageSlot(cfg, categoryId, slot);
      productsService.invalidateProductImageCache(categoryId, slot);
      return {
        categoryId,
        slot,
        removed: true,
      };
    },

    async listOrders(
      ownerEmail,
      { filter, date, search, q, paymentMode = 'all', sortBy = 'newest', pageIndex, pageSize },
      opts = {}
    ) {
      if (!opts.skipApprovalCheck) {
        await assertSellerApproved(ownerEmail);
      }
      const searchText = String(search ?? q ?? '').trim();
      const hasExtra = Boolean((paymentMode && paymentMode !== 'all') || (sortBy && sortBy !== 'newest'));
      const args = [ownerEmail, filter, pageIndex, pageSize, date, searchText];
      if (hasExtra) args.push({ paymentMode, sortBy });
      const { rows, totalRecords } = await sellerRepo.listSellerOrdersPaged(...args);
      const items = rows.map(normalizeOrderRow);
      activeProdService?.prewarmSlotOneImages?.(items.map((i) => i.categoryId));
      return {
        filter,
        date: date || null,
        search: searchText || null,
        paymentMode,
        sortBy,
        pageIndex,
        pageSize,
        totalRecords,
        totalPages: Math.max(1, Math.ceil(totalRecords / pageSize)),
        items,
      };
    },

    async updateOrderPacking(ownerEmail, orderId, { packingStatus, itemId }) {
      await assertSellerApproved(ownerEmail);
      const res = await sellerRepo.updateSellerOrderPacking(
        ownerEmail,
        orderId,
        packingStatus,
        itemId
      );
      if (!res || res.rowsAffected === 0) {
        throw new AppError(`Order "${orderId}" not found for your seller account.`, 404, 'ORDER_NOT_FOUND');
      }
      return {
        orderId,
        itemId: itemId || null,
        packingStatus: res.packingStatus,
        packingDate: res.packingDate,
      };
    },

    async getProfile(ownerEmail) {
      const [row, regResult, photoResult] = await Promise.all([
        sellerRepo.getSellerProfileDetails(ownerEmail),
        sellerRepo.getBusinessRegistrationByEmail
          ? sellerRepo.getBusinessRegistrationByEmail(ownerEmail)
          : Promise.resolve(null),
        sellerRepo.getSellerProfilePhotoMetaByEmail
          ? sellerRepo.getSellerProfilePhotoMetaByEmail(ownerEmail)
          : Promise.resolve(null),
      ]);
      if (!row) {
        throw new AppError('Seller profile not found.', 404, 'SELLER_NOT_FOUND');
      }
      const state = resolveSellerApprovalState(regResult);
      const photoState = formatSellerPhotoState(row.id, photoResult);
      return {
        id: row.id,
        userName: row.UserName || '',
        email: String(row.Emailid || ownerEmail).trim(),
        mobile: row.Mobile || '',
        registrationDate: row.Acc_CreatedDate || '',
        activeStatus: row.ActiveStatus || '',
        extendedProfileSupported: state.tableSupported,
        approvalStatus: state.approvalStatus,
        rejectionReason: state.rejectionReason,
        reviewedDate: state.reviewedDate,
        businessRegistration: state.businessRegistration,
        ...photoState,
        missingTablesNote: state.tableSupported
          ? ''
          : 'BusinessRegistrationDetails table is not available in the active database.',
      };
    },

    async getProfilePhotoMeta(ownerEmail) {
      const [row, photoResult] = await Promise.all([
        sellerRepo.getSellerProfileDetails(ownerEmail),
        sellerRepo.getSellerProfilePhotoMetaByEmail
          ? sellerRepo.getSellerProfilePhotoMetaByEmail(ownerEmail)
          : Promise.resolve({ tableSupported: false, record: null }),
      ]);
      if (!row) {
        throw new AppError('Seller profile not found.', 404, 'SELLER_NOT_FOUND');
      }
      return {
        sellerId: row.id,
        ...formatSellerPhotoState(row.id, photoResult),
      };
    },

    async uploadProfilePhoto(ownerEmail, file) {
      const fileBuffer = file?.buffer;
      if (!fileBuffer || !fileBuffer.length) {
        throw new AppError('Profile photo image file is required.', 400, 'IMAGE_REQUIRED');
      }
      const detectedMime = detectImageMime(fileBuffer);
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(detectedMime)) {
        throw new AppError(
          'Only JPEG, PNG, and WebP profile photos are supported.',
          400,
          'INVALID_IMAGE_TYPE'
        );
      }

      const accountRow = await sellerRepo.getSellerProfileDetails(ownerEmail);
      if (!accountRow) {
        throw new AppError('Seller account not found.', 404, 'SELLER_NOT_FOUND');
      }
      if (String(accountRow.ActiveStatus || '').toUpperCase() !== 'ACTIVE') {
        throw new AppError(
          'Seller account must be ACTIVE (OTP verified) before uploading a profile photo.',
          403,
          'SELLER_INACTIVE'
        );
      }

      const canonicalEmail = String(accountRow.Emailid || ownerEmail).trim();
      const fileName = sanitizeUploadFileName(file?.originalname);
      const saved = await sellerRepo.upsertSellerProfilePhoto(canonicalEmail, {
        photoBuffer: fileBuffer,
        contentType: detectedMime,
        fileName,
      });
      return {
        sellerId: accountRow.id,
        ...formatSellerPhotoState(accountRow.id, saved),
      };
    },

    async removeProfilePhoto(ownerEmail) {
      const accountRow = await sellerRepo.getSellerProfileDetails(ownerEmail);
      if (!accountRow) {
        throw new AppError('Seller account not found.', 404, 'SELLER_NOT_FOUND');
      }
      if (String(accountRow.ActiveStatus || '').toUpperCase() !== 'ACTIVE') {
        throw new AppError('Seller account is inactive.', 403, 'SELLER_INACTIVE');
      }
      const canonicalEmail = String(accountRow.Emailid || ownerEmail).trim();
      const delRes = await sellerRepo.deleteSellerProfilePhoto(canonicalEmail);
      return {
        sellerId: accountRow.id,
        removed: Boolean(delRes?.removed),
        ...formatSellerPhotoState(accountRow.id, {
          tableSupported: Boolean(delRes?.tableSupported),
          record: null,
        }),
      };
    },

    async getProfilePhotoBinary(sellerId) {
      const row = await sellerRepo.getSellerProfilePhotoBinaryBySellerId(sellerId);
      if (!row || !row.PhotoData || !row.PhotoData.length) {
        throw new AppError('Seller profile photo not found.', 404, 'PROFILE_PHOTO_NOT_FOUND');
      }
      const buffer = Buffer.isBuffer(row.PhotoData) ? row.PhotoData : Buffer.from(row.PhotoData);
      const storedMime = String(row.ContentType || '').trim().toLowerCase();
      const mimeType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(storedMime)
        ? storedMime
        : detectImageMime(buffer);
      const updatedTs = row.UpdatedOn ? new Date(row.UpdatedOn).getTime() : 0;
      const etag = `"seller-photo-${Number(sellerId)}-${updatedTs || buffer.length}"`;
      return {
        buffer,
        mimeType,
        fileName: row.FileName || null,
        etag,
      };
    },

    async getBusinessRegistration(ownerEmail) {
      const [accountRow, regResult, photoResult] = await Promise.all([
        sellerRepo.getSellerProfileDetails(ownerEmail),
        sellerRepo.getBusinessRegistrationByEmail(ownerEmail),
        sellerRepo.getSellerProfilePhotoMetaByEmail
          ? sellerRepo.getSellerProfilePhotoMetaByEmail(ownerEmail)
          : Promise.resolve(null),
      ]);
      if (!accountRow) {
        throw new AppError('Seller account not found.', 404, 'SELLER_NOT_FOUND');
      }
      const state = resolveSellerApprovalState(regResult);
      const photoState = formatSellerPhotoState(accountRow.id, photoResult);
      return {
        seller: {
          id: accountRow.id,
          userName: accountRow.UserName || '',
          email: String(accountRow.Emailid || ownerEmail).trim(),
          mobile: accountRow.Mobile || '',
          registrationDate: accountRow.Acc_CreatedDate || '',
          activeStatus: accountRow.ActiveStatus || '',
          ...photoState,
        },
        ...photoState,
        ...state,
      };
    },

    async getBusinessRegistrationOptions() {
      return sellerRepo.getBusinessRegistrationFieldOptions();
    },

    async submitBusinessRegistration(ownerEmail, payload) {
      const accountRow = await sellerRepo.getSellerProfileDetails(ownerEmail);
      if (!accountRow) {
        throw new AppError('Seller account not found.', 404, 'SELLER_NOT_FOUND');
      }
      if (String(accountRow.ActiveStatus || '').toUpperCase() !== 'ACTIVE') {
        throw new AppError(
          'Seller account must be ACTIVE (OTP verified) before submitting Business Registration.',
          403,
          'SELLER_INACTIVE'
        );
      }

      const canonicalEmail = String(accountRow.Emailid || ownerEmail).trim();
      const existingReg = await sellerRepo.getBusinessRegistrationByEmail(canonicalEmail);
      const currentState = resolveSellerApprovalState(existingReg);
      if (!currentState.tableSupported) {
        throw new AppError(
          'BusinessRegistrationDetails table is not available in this database.',
          501,
          'FEATURE_REQUIRES_DB_SP_APPROVAL'
        );
      }
      if (currentState.approvalStatus === 'Pending') {
        throw new AppError(
          'Your Business Registration has already been submitted and is pending Admin approval.',
          409,
          'BUSINESS_ALREADY_PENDING'
        );
      }
      if (currentState.approvalStatus === 'Approved') {
        throw new AppError(
          'Your Business Registration is already approved.',
          409,
          'BUSINESS_ALREADY_APPROVED'
        );
      }

      const { insertedId, latest } = await sellerRepo.insertBusinessRegistrationDetails(
        canonicalEmail,
        payload
      );
      const photoResult = sellerRepo.getSellerProfilePhotoMetaByEmail
        ? await sellerRepo.getSellerProfilePhotoMetaByEmail(canonicalEmail)
        : null;
      const photoState = formatSellerPhotoState(accountRow.id, photoResult);
      const nextState = resolveSellerApprovalState(latest);
      const user = {
        role: 'seller',
        email: canonicalEmail,
        mobile: accountRow.Mobile || '',
        userName: accountRow.UserName || '',
        approvalStatus: nextState.approvalStatus,
        hasBusinessDetails: Boolean(nextState.businessRegistration),
        businessTableSupported: nextState.tableSupported,
        hasProfilePhoto: photoState.hasProfilePhoto,
        profilePhotoUrl: photoState.profilePhotoUrl,
        profilePhotoUpdatedAt: photoState.profilePhotoUpdatedAt,
      };
      const token = signAuthToken(user);
      return {
        businessRegistrationId: insertedId || nextState.businessRegistration?.businessRegistrationId || 0,
        token,
        user,
        ...photoState,
        ...nextState,
      };
    },

    async refreshSellerSession(ownerEmail) {
      const [accountRow, regResult, photoResult] = await Promise.all([
        sellerRepo.getSellerProfileDetails(ownerEmail),
        sellerRepo.getBusinessRegistrationByEmail(ownerEmail),
        sellerRepo.getSellerProfilePhotoMetaByEmail
          ? sellerRepo.getSellerProfilePhotoMetaByEmail(ownerEmail)
          : Promise.resolve(null),
      ]);
      if (!accountRow) {
        throw new AppError('Seller account not found.', 404, 'SELLER_NOT_FOUND');
      }
      if (String(accountRow.ActiveStatus || '').toUpperCase() !== 'ACTIVE') {
        throw new AppError('Seller account is inactive.', 403, 'SELLER_INACTIVE');
      }

      const canonicalEmail = String(accountRow.Emailid || ownerEmail).trim();
      const state = resolveSellerApprovalState(regResult);
      const photoState = formatSellerPhotoState(accountRow.id, photoResult);
      const user = {
        role: 'seller',
        email: canonicalEmail,
        mobile: accountRow.Mobile || '',
        userName: accountRow.UserName || '',
        approvalStatus: state.approvalStatus,
        hasBusinessDetails: Boolean(state.businessRegistration),
        businessTableSupported: state.tableSupported,
        hasProfilePhoto: photoState.hasProfilePhoto,
        profilePhotoUrl: photoState.profilePhotoUrl,
        profilePhotoUpdatedAt: photoState.profilePhotoUpdatedAt,
      };
      const token = signAuthToken(user);
      return {
        token,
        user,
        ...photoState,
        ...state,
      };
    },

    async unsupportedProductMutation() {
      throw new NotImplementedFeatureError(
        'Edit or deactivate single product',
        'No SP exists in DB01/DB04 to edit or deactivate an individual product by CategoryID.'
      );
    },

    async unsupportedFulfillmentMutation() {
      throw new NotImplementedFeatureError(
        'Update order PackingStatus / OrderVerification',
        'No SP exists in __________02PhilowinsCart to update PackingStatus, OrderVerification, or OrderSendDate.'
      );
    },
  };
}

module.exports = {
  createSellerService,
  sellerService: createSellerService(),
};
