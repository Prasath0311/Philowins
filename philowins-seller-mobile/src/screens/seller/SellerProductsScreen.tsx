import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sellerApi } from '../../api/endpoints';
import { SellerProductForm } from '../../components/seller/SellerProductForm';
import {
  SellerPortalShell,
  type SellerRouteKey,
} from '../../components/seller/SellerPortalShell';
import { PaginationBar } from '../../components/seller/PaginationBar';
import {
  AmazonFilterModal,
  type SellerFilterSection,
} from '../../components/seller/AmazonFilterModal';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { EmptyView, ErrorView } from '../../components/common/StateViews';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type {
  SellerProductApprovalSummary,
  SellerProductSummary,
  SellerSegmentFilter,
} from '../../types/api.types';
import { FadeIn, MOTION, PressableScale, StatusChip, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

const SEGMENTS: Array<{ id: SellerSegmentFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'womens', label: 'Women' },
  { id: 'mens', label: 'Men' },
  { id: 'girls', label: 'Girls' },
  { id: 'boys', label: 'Boys' },
  { id: 'electronics', label: 'Electronics' },
];

type StatusFilter = 'all' | 'active' | 'inactive';
type ApprovalFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';
type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
type ProductSort = 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc';

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Deactive' },
  { id: 'all', label: 'All' },
];

const APPROVAL_FILTERS: Array<{ id: ApprovalFilter; label: string }> = [
  { id: 'all', label: 'All Approval States' },
  { id: 'pending', label: 'Pending Approval' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'suspended', label: 'Suspended' },
];

const STOCK_FILTERS: Array<{ id: StockFilter; label: string }> = [
  { id: 'all', label: 'Any Stock' },
  { id: 'in_stock', label: 'In Stock' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'out_of_stock', label: 'Out' },
];

const SORT_OPTIONS: Array<{ id: ProductSort; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'price_asc', label: 'Price ↑' },
  { id: 'price_desc', label: 'Price ↓' },
  { id: 'stock_asc', label: 'Stock ↑' },
];

interface ProductTableCol {
  key: string;
  label: string;
  width: number;
}

const PRODUCT_TABLE_COLS: ProductTableCol[] = [
  { key: 'image', label: 'Image', width: 68 },
  { key: 'categoryId', label: 'CategoryID', width: 108 },
  { key: 'segment', label: 'Category', width: 105 },
  { key: 'product', label: 'Product & Brand', width: 220 },
  { key: 'variant', label: 'Color / Model / Size', width: 155 },
  { key: 'price', label: 'MRP', width: 88 },
  { key: 'discount', label: 'Discount', width: 78 },
  { key: 'finalPrice', label: 'FinalPrice', width: 96 },
  { key: 'totalStock', label: 'Stock', width: 88 },
  { key: 'dateAdded', label: 'DateAdded', width: 145 },
  { key: 'status', label: 'Approval & Live', width: 148 },
  { key: 'actions', label: 'Actions', width: 255 },
];

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;
const LOW_STOCK_THRESHOLD = 5;

function variantSummary(item: SellerProductSummary): string {
  const parts = [item.color];
  if (item.segment === 'electronics') {
    const model = [item.modelName, item.modelNumber].filter((v) => v && v !== 'Nill').join(' · ');
    if (model) parts.push(model);
    else if (item.productList) parts.push(item.productList);
  } else if (item.size) {
    parts.push(item.size);
  }
  return parts.filter(Boolean).join(' · ') || '-';
}

function getApprovalBadgeProps(item: SellerProductSummary): {
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  label: string;
} | null {
  if (!item.approvalTableSupported && !item.approvalStatus) return null;
  const st = String(item.approvalStatus || '').trim();
  if (st === 'Pending') return { tone: 'warning', label: 'Pending Approval' };
  if (st === 'Rejected') return { tone: 'danger', label: 'Rejected' };
  if (st === 'Suspended') return { tone: 'danger', label: 'Suspended' };
  return null;
}

export const SellerProductsScreen: React.FC<{
  onNavigateRoute?: (route: SellerRouteKey) => void;
}> = ({ onNavigateRoute }) => {
  const [segment, setSegment] = useState<SellerSegmentFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<ProductSort>('newest');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [items, setItems] = useState<SellerProductSummary[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [approvalSummary, setApprovalSummary] = useState<SellerProductApprovalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SellerProductSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [tableBodyHeight, setTableBodyHeight] = useState<number>(0);
  const [tableHeaderHeight, setTableHeaderHeight] = useState<number>(38);

  const reqIdRef = useRef(0);
  const actionLock = useRef(false);
  const toast = useToast();

  const filterSections = useMemo<SellerFilterSection[]>(
    () => [
      { key: 'approval', title: 'Admin Approval', value: approvalFilter, options: APPROVAL_FILTERS },
      { key: 'status', title: 'Store Visibility', value: statusFilter, options: STATUS_FILTERS },
      { key: 'segment', title: 'Category', value: segment, options: SEGMENTS },
      { key: 'stock', title: 'Stock Level', value: stockFilter, options: STOCK_FILTERS },
      { key: 'sort', title: 'Sort Products By', value: sortBy, options: SORT_OPTIONS },
    ],
    [approvalFilter, statusFilter, segment, stockFilter, sortBy]
  );

  const activeFilterCount =
    (segment !== 'all' ? 1 : 0) +
    (approvalFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'active' ? 1 : 0) +
    (stockFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const clearAllFilters = () => {
    setSegment('all');
    setApprovalFilter('all');
    setStatusFilter('active');
    setStockFilter('all');
    setSortBy('newest');
    setSearchQuery('');
    setAppliedSearch('');
    setPageIndex(1);
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(trimmed);
      setPageIndex(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery, appliedSearch]);

  const loadProducts = useCallback(
    async (
      seg: SellerSegmentFilter,
      st: StatusFilter,
      appr: ApprovalFilter,
      page: number,
      limit: number,
      search: string,
      stock: StockFilter,
      sort: ProductSort,
      isRefresh = false
    ) => {
      const reqId = ++reqIdRef.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await sellerApi.listProducts(
          seg,
          page,
          limit,
          undefined,
          appr !== 'all' && appr !== 'approved' ? 'all' : st,
          search || undefined,
          { approvalStatus: appr, stockStatus: stock, sortBy: sort }
        );
        if (reqId !== reqIdRef.current) return;
        const nextTotal = Number(res.totalRecords || 0);
        const maxPages = Math.max(1, Math.ceil(nextTotal / limit));
        if (page > maxPages) {
          setPageIndex(maxPages);
          return;
        }
        setItems(res.items || []);
        setTotalRecords(nextTotal);
        setApprovalSummary(res.approvalSummary || null);
      } catch (err) {
        if (reqId === reqIdRef.current) {
          setError((err as Error).message || 'Could not load products.');
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, false);
  }, [segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, loadProducts]);

  const handleChangePageSize = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(1);
  }, []);

  const handleToggleActive = useCallback(
    async (item: SellerProductSummary) => {
      if (actionLock.current) return;
      const approvalBadge = getApprovalBadgeProps(item);
      const currentlyActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
      const nextStatus: 'Yes' | 'No' = currentlyActive ? 'No' : 'Yes';
      if (nextStatus === 'Yes' && approvalBadge) {
        showAlert(
          'Admin Approval Required',
          item.approvalStatus === 'Rejected'
            ? `Rejected reason: ${item.rejectionReason || 'Needs review'}. Tap Fix & Resubmit to edit and submit again.`
            : item.approvalStatus === 'Suspended'
              ? 'This listing is currently suspended by Admin.'
              : 'This listing is awaiting Admin approval and cannot be set Active yet.'
        );
        return;
      }
      actionLock.current = true;
      setBusyId(item.categoryId);
      try {
        await sellerApi.toggleProductStatus(item.categoryId, nextStatus);
        if (
          approvalFilter === 'all' &&
          ((statusFilter === 'active' && nextStatus === 'No') ||
            (statusFilter === 'inactive' && nextStatus === 'Yes'))
        ) {
          setItems((curr) => curr.filter((it) => it.categoryId !== item.categoryId));
          setTotalRecords((prev) => Math.max(0, prev - 1));
          void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, true);
        } else {
          setItems((curr) =>
            curr.map((it) =>
              it.categoryId === item.categoryId ? { ...it, isActive: nextStatus } : it
            )
          );
        }
        toast.success(
          `${item.categoryId} marked ${nextStatus === 'Yes' ? 'Active' : 'Deactive'}`
        );
      } catch (err) {
        showAlert('Status Update Failed', (err as Error).message);
      } finally {
        actionLock.current = false;
        setBusyId(null);
      }
    },
    [appliedSearch, approvalFilter, loadProducts, pageIndex, pageSize, segment, sortBy, statusFilter, stockFilter, toast]
  );

  const handleDelete = useCallback(
    (item: SellerProductSummary) => {
      if (actionLock.current) return;
      showAlert(
        `Delete ${item.categoryId}?`,
        `Delete "${item.productName}"? This removes it from your catalog and storefront.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              void (async () => {
                if (actionLock.current) return;
                actionLock.current = true;
                setBusyId(item.categoryId);
                try {
                  await sellerApi.deleteProduct(item.categoryId);
                  setItems((curr) => curr.filter((it) => it.categoryId !== item.categoryId));
                  setTotalRecords((prev) => Math.max(0, prev - 1));
                  toast.success(`Deleted ${item.categoryId}`);
                  void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, true);
                } catch (err) {
                  showAlert('Delete Failed', (err as Error).message);
                } finally {
                  actionLock.current = false;
                  setBusyId(null);
                }
              })();
            },
          },
        ]
      );
    },
    [appliedSearch, approvalFilter, loadProducts, pageIndex, pageSize, segment, sortBy, statusFilter, stockFilter, toast]
  );

  const renderRowActions = (item: SellerProductSummary, compact = false) => {
    const isItemActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
    const approvalBlocked = Boolean(getApprovalBadgeProps(item));
    const isRejected = item.approvalStatus === 'Rejected';
    const rowBusy = busyId === item.categoryId;
    return (
      <View style={compact ? styles.tableActionsRow : styles.btnRow}>
        <PressableScale
          onPress={() => setEditing(item)}
          disabled={rowBusy}
          haptic="light"
          style={compact ? styles.tblEditBtn : styles.editBtn}
        >
          <Ionicons name="create-outline" size={14} color={COLORS.textInverse} />
          <Text style={styles.editText}>{isRejected ? 'Fix' : 'Edit'}</Text>
        </PressableScale>

        <PressableScale
          onPress={() => void handleToggleActive(item)}
          disabled={rowBusy}
          haptic="selection"
          style={[
            compact ? styles.tblToggleBtn : styles.toggleBtn,
            approvalBlocked
              ? styles.lockedToggleBtn
              : isItemActive
                ? styles.deactivateBtn
                : styles.activateBtn,
          ]}
        >
          {rowBusy ? (
            <ActivityIndicator
              size="small"
              color={isItemActive ? COLORS.warningAmber : COLORS.successGreen}
            />
          ) : (
            <Text
              style={[
                styles.toggleText,
                approvalBlocked
                  ? styles.lockedToggleText
                  : isItemActive
                    ? styles.deactivateText
                    : styles.activateText,
              ]}
            >
              {approvalBlocked ? 'Locked' : isItemActive ? 'Deactive' : 'Active'}
            </Text>
          )}
        </PressableScale>

        <PressableScale
          onPress={() => handleDelete(item)}
          disabled={rowBusy}
          haptic="light"
          style={compact ? styles.tblDeleteBtn : styles.deleteBtn}
          accessibilityLabel={`Delete ${item.productName}`}
        >
          <Ionicons name="trash-outline" size={14} color={COLORS.dangerRed} />
          {!compact ? <Text style={styles.deleteText}>Delete</Text> : null}
        </PressableScale>
      </View>
    );
  };

  const body = (
    <>
      <View style={styles.screenWrap}>
        <View style={styles.panelCard}>
          {/* Header + View Mode Switcher (no breadcrumb) */}
          <View style={styles.headRow}>
            <View style={styles.titleBlock}>
              <View style={styles.titleRow}>
                <Text style={styles.heading}>Products</Text>
                <View style={styles.totalBadge}>
                  <Text style={styles.totalBadgeTxt}>{totalRecords}</Text>
                </View>
                <View style={styles.statusMiniBadge}>
                  <Text style={styles.statusMiniTxt}>
                    {approvalFilter !== 'all'
                      ? APPROVAL_FILTERS.find((a) => a.id === approvalFilter)?.label || approvalFilter
                      : statusFilter === 'active'
                        ? 'Active'
                        : statusFilter === 'inactive'
                          ? 'Deactive'
                          : 'All'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.headRightRow}>
              <TouchableOpacity
                onPress={() =>
                  void loadProducts(
                    segment,
                    statusFilter,
                    approvalFilter,
                    pageIndex,
                    pageSize,
                    appliedSearch,
                    stockFilter,
                    sortBy,
                    true
                  )
                }
                disabled={refreshing || loading}
                activeOpacity={0.85}
                style={[styles.refreshBtn, (refreshing || loading) && styles.refreshBtnBusy]}
                accessibilityLabel="Refresh products and approval status"
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color="#0F172A" />
                ) : (
                  <Ionicons name="refresh-outline" size={16} color="#0F172A" />
                )}
                <Text style={styles.refreshBtnTxt}>
                  {refreshing ? 'Refreshing...' : 'Refresh'}
                </Text>
              </TouchableOpacity>

              <View style={styles.viewSwitch}>
                <TouchableOpacity
                  onPress={() => setViewMode('table')}
                  style={[styles.viewBtn, viewMode === 'table' && styles.viewBtnActive]}
                >
                  <Ionicons
                    name="grid-outline"
                    size={15}
                    color={viewMode === 'table' ? '#FFFFFF' : '#475569'}
                  />
                  <Text style={[styles.viewBtnTxt, viewMode === 'table' && styles.viewBtnTxtActive]}>
                    Table
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setViewMode('cards')}
                  style={[styles.viewBtn, viewMode === 'cards' && styles.viewBtnActive]}
                >
                  <Ionicons
                    name="list-outline"
                    size={15}
                    color={viewMode === 'cards' ? '#FFFFFF' : '#475569'}
                  />
                  <Text style={[styles.viewBtnTxt, viewMode === 'cards' && styles.viewBtnTxtActive]}>
                    Cards
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Compact Amazon-Style Search + Single Filter Button */}
          <View style={styles.subFilterBar}>
            <View style={styles.amazonToolbar}>
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={16} color="#64748B" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={() => {
                    setAppliedSearch(searchQuery.trim());
                    setPageIndex(1);
                  }}
                  returnKeyType="search"
                  placeholder="Search ID, name, brand, color..."
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                />
                {searchQuery ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchQuery('');
                      setAppliedSearch('');
                      setPageIndex(1);
                    }}
                  >
                    <Ionicons name="close-circle" size={17} color="#94A3B8" />
                  </TouchableOpacity>
                ) : null}
              </View>

              <TouchableOpacity
                onPress={() => setFilterOpen(true)}
                style={[
                  styles.amazonFilterBtn,
                  activeFilterCount > 0 && styles.amazonFilterBtnActive,
                ]}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="options-outline"
                  size={16}
                  color={activeFilterCount > 0 ? '#0F766E' : '#0F172A'}
                />
                <Text
                  style={[
                    styles.amazonFilterTxt,
                    activeFilterCount > 0 && styles.amazonFilterTxtActive,
                  ]}
                >
                  Filters
                </Text>
                {activeFilterCount > 0 ? (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeTxt}>{activeFilterCount}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            </View>

            {approvalSummary && (approvalSummary.pending > 0 || approvalSummary.rejected > 0 || approvalSummary.suspended > 0) ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.activeChipsScroll}
                contentContainerStyle={styles.activeChipsRow}
              >
                {approvalSummary.pending > 0 ? (
                  <TouchableOpacity
                    onPress={() => {
                      setApprovalFilter((curr) => (curr === 'pending' ? 'all' : 'pending'));
                      setPageIndex(1);
                    }}
                    style={[
                      styles.approvalQuickPill,
                      styles.approvalPendingPill,
                      approvalFilter === 'pending' && styles.approvalQuickPillActive,
                    ]}
                  >
                    <Ionicons name="time-outline" size={13} color="#B45309" />
                    <Text style={styles.approvalPendingTxt}>
                      Pending Approval ({approvalSummary.pending})
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {approvalSummary.rejected > 0 ? (
                  <TouchableOpacity
                    onPress={() => {
                      setApprovalFilter((curr) => (curr === 'rejected' ? 'all' : 'rejected'));
                      setPageIndex(1);
                    }}
                    style={[
                      styles.approvalQuickPill,
                      styles.approvalRejectedPill,
                      approvalFilter === 'rejected' && styles.approvalQuickPillActive,
                    ]}
                  >
                    <Ionicons name="alert-circle-outline" size={13} color="#B91C1C" />
                    <Text style={styles.approvalRejectedTxt}>
                      Rejected ({approvalSummary.rejected})
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {approvalSummary.suspended > 0 ? (
                  <TouchableOpacity
                    onPress={() => {
                      setApprovalFilter((curr) => (curr === 'suspended' ? 'all' : 'suspended'));
                      setPageIndex(1);
                    }}
                    style={[
                      styles.approvalQuickPill,
                      styles.approvalRejectedPill,
                      approvalFilter === 'suspended' && styles.approvalQuickPillActive,
                    ]}
                  >
                    <Ionicons name="ban-outline" size={13} color="#B91C1C" />
                    <Text style={styles.approvalRejectedTxt}>
                      Suspended ({approvalSummary.suspended})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </ScrollView>
            ) : null}

            {activeFilterCount > 0 || appliedSearch ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.activeChipsScroll}
                contentContainerStyle={styles.activeChipsRow}
              >
                {approvalFilter !== 'all' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setApprovalFilter('all');
                      setPageIndex(1);
                    }}
                    style={styles.filterTag}
                  >
                    <Text style={styles.filterTagTxt}>
                      Approval: {APPROVAL_FILTERS.find((a) => a.id === approvalFilter)?.label || approvalFilter}
                    </Text>
                    <Ionicons name="close-circle" size={14} color="#1D4ED8" />
                  </TouchableOpacity>
                ) : null}
                {segment !== 'all' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSegment('all');
                      setPageIndex(1);
                    }}
                    style={styles.filterTag}
                  >
                    <Text style={styles.filterTagTxt}>{segment.toUpperCase()}</Text>
                    <Ionicons name="close-circle" size={14} color="#1D4ED8" />
                  </TouchableOpacity>
                ) : null}
                {statusFilter !== 'active' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setStatusFilter('active');
                      setPageIndex(1);
                    }}
                    style={styles.filterTag}
                  >
                    <Text style={styles.filterTagTxt}>
                      Status: {statusFilter === 'inactive' ? 'Deactive' : 'All'}
                    </Text>
                    <Ionicons name="close-circle" size={14} color="#1D4ED8" />
                  </TouchableOpacity>
                ) : null}
                {stockFilter !== 'all' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setStockFilter('all');
                      setPageIndex(1);
                    }}
                    style={styles.filterTag}
                  >
                    <Text style={styles.filterTagTxt}>Stock: {stockFilter.replace('_', ' ')}</Text>
                    <Ionicons name="close-circle" size={14} color="#1D4ED8" />
                  </TouchableOpacity>
                ) : null}
                {sortBy !== 'newest' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSortBy('newest');
                      setPageIndex(1);
                    }}
                    style={styles.filterTag}
                  >
                    <Text style={styles.filterTagTxt}>Sort: {sortBy.replace('_', ' ')}</Text>
                    <Ionicons name="close-circle" size={14} color="#1D4ED8" />
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={clearAllFilters} style={styles.clearAllChip}>
                  <Text style={styles.clearAllChipTxt}>Clear all</Text>
                </TouchableOpacity>
              </ScrollView>
            ) : null}
          </View>

          <AmazonFilterModal
            visible={filterOpen}
            title="Filter & Sort Products"
            sections={filterSections}
            onApply={(next) => {
              setApprovalFilter((next.approval || 'all') as ApprovalFilter);
              setStatusFilter((next.status || 'active') as StatusFilter);
              setSegment((next.segment || 'all') as SellerSegmentFilter);
              setStockFilter((next.stock || 'all') as StockFilter);
              setSortBy((next.sort || 'newest') as ProductSort);
              setPageIndex(1);
            }}
            onResetAll={clearAllFilters}
            onClose={() => setFilterOpen(false)}
          />

          {/* Fixed Table Frame: ONLY table body scrolls vertically/horizontally; sticky paginator at bottom */}
          <View style={styles.tableFrame}>
            <View
              style={styles.tableBodyArea}
              onLayout={(e) => {
                const next = Math.round(e.nativeEvent.layout.height);
                if (next > 0 && Math.abs(next - tableBodyHeight) > 1) {
                  setTableBodyHeight(next);
                }
              }}
            >
              {loading ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color="#0F172A" />
                  <Text style={styles.loadingTxt}>Loading products...</Text>
                </View>
              ) : error && items.length === 0 ? (
                <ErrorView
                  message={error}
                  onRetry={() =>
                    void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, false)
                  }
                />
              ) : items.length === 0 ? (
                <EmptyView
                  icon="pricetags-outline"
                  title="No matching products"
                  hint={
                    statusFilter === 'inactive'
                      ? 'No deactivated products matched in this filter.'
                      : 'Try another filter or add a new product.'
                  }
                />
              ) : viewMode === 'table' ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator
                  style={styles.tableWrap}
                  contentContainerStyle={styles.hScrollContent}
                >
                  <View style={styles.tableInnerCol}>
                    <View
                      style={styles.tableHeaderRow}
                      onLayout={(e) => {
                        const next = Math.round(e.nativeEvent.layout.height);
                        if (next > 0 && next !== tableHeaderHeight) {
                          setTableHeaderHeight(next);
                        }
                      }}
                    >
                      {PRODUCT_TABLE_COLS.map((col) => (
                        <View key={col.key} style={[styles.tableHeaderCell, { width: col.width }]}>
                          <Text style={styles.tableHeaderTxt} numberOfLines={1}>
                            {col.label}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <FlatList
                      data={items}
                      keyExtractor={(item, idx) => `${item.segment || 'seg'}_${item.categoryId}_${idx}`}
                      style={[
                        styles.tableRowsScroll,
                        tableBodyHeight > 0
                          ? {
                              height: Math.max(140, tableBodyHeight - tableHeaderHeight),
                              maxHeight: Math.max(140, tableBodyHeight - tableHeaderHeight),
                            }
                          : { maxHeight: 380 },
                      ]}
                      initialNumToRender={12}
                      maxToRenderPerBatch={15}
                      windowSize={5}
                      removeClippedSubviews={Platform.OS !== 'web'}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator
                      refreshControl={
                        <RefreshControl
                          refreshing={refreshing}
                          onRefresh={() =>
                            void loadProducts(
                              segment,
                              statusFilter,
                              approvalFilter,
                              pageIndex,
                              pageSize,
                              appliedSearch,
                              stockFilter,
                              sortBy,
                              true
                            )
                          }
                        />
                      }
                      renderItem={({ item, index: idx }) => {
                  const isItemActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
                  return (
                    <TouchableOpacity
                      onPress={() => setEditing(item)}
                      activeOpacity={0.86}
                      style={[
                        styles.tableRow,
                        idx % 2 === 1 && styles.tableRowAlt,
                        !isItemActive && styles.tableRowInactive,
                      ]}
                    >
                      {PRODUCT_TABLE_COLS.map((col) => {
                        if (col.key === 'image') {
                          return (
                            <View
                              key={col.key}
                              style={[styles.tableCell, { width: col.width, alignItems: 'center' }]}
                            >
                              <SmartProductImage
                                uri={item.imageUrl}
                                style={styles.tableThumb}
                                resizeMode="contain"
                                fallbackIconSize={20}
                              />
                            </View>
                          );
                        }
                        if (col.key === 'categoryId') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.codeBadge} numberOfLines={1}>
                                {item.categoryId}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'segment') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.tableSub} numberOfLines={1}>
                                {(item.segment || segment).toUpperCase()}
                              </Text>
                              <Text style={styles.tableCellTxt} numberOfLines={1}>
                                {item.categoryName || '-'}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'product') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.tableTitle} numberOfLines={1}>
                                {item.productName}
                              </Text>
                              <Text style={styles.tableSub} numberOfLines={1}>
                                {item.brandName || '-'}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'variant') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.tableCellTxt} numberOfLines={2}>
                                {variantSummary(item)}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'price') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.priceStrike} numberOfLines={1}>
                                {formatInr(item.price)}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'discount') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.tableCellTxt} numberOfLines={1}>
                                {Math.round(item.discount)}%
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'finalPrice') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.finalGreenText} numberOfLines={1}>
                                {formatInr(item.finalPrice)}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'totalStock') {
                          const stockColor =
                            item.totalStock <= 0
                              ? COLORS.dangerRed
                              : item.totalStock <= LOW_STOCK_THRESHOLD
                                ? COLORS.warningAmber
                                : '#2563EB';
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={[styles.stockTxt, { color: stockColor }]} numberOfLines={1}>
                                {item.totalStock}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'dateAdded') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.tableCellTxt} numberOfLines={1}>
                                {item.dateAdded || item.createdDate || '-'}
                              </Text>
                            </View>
                          );
                        }
                        if (col.key === 'status') {
                          const appBadge = getApprovalBadgeProps(item);
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width, gap: 4 }]}>
                              <StatusChip
                                compact
                                tone={appBadge ? appBadge.tone : isItemActive ? 'success' : 'neutral'}
                                label={appBadge ? appBadge.label : isItemActive ? 'Active' : 'Deactive'}
                              />
                              {item.approvalStatus === 'Rejected' && item.rejectionReason ? (
                                <Text style={styles.rejHintTxt} numberOfLines={2}>
                                  {item.rejectionReason}
                                </Text>
                              ) : null}
                            </View>
                          );
                        }
                        if (col.key === 'actions') {
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              {renderRowActions(item, true)}
                            </View>
                          );
                        }
                        return null;
                      })}
                    </TouchableOpacity>
                  );
                }}
                    />
                  </View>
                </ScrollView>
              ) : (
                <FlatList
                  data={items}
                  keyExtractor={(item, idx) => `${item.segment || 'seg'}_${item.categoryId}_${idx}`}
                  style={[
                    styles.cardsScroll,
                    tableBodyHeight > 0
                      ? {
                          height: Math.max(140, tableBodyHeight),
                          maxHeight: Math.max(140, tableBodyHeight),
                        }
                      : { maxHeight: 420 },
                  ]}
                  initialNumToRender={10}
                  maxToRenderPerBatch={12}
                  windowSize={5}
                  removeClippedSubviews={Platform.OS !== 'web'}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                  contentContainerStyle={styles.cardsList}
                  refreshControl={
                    <RefreshControl
                      refreshing={refreshing}
                      onRefresh={() =>
                        void loadProducts(
                          segment,
                          statusFilter,
                          approvalFilter,
                          pageIndex,
                          pageSize,
                          appliedSearch,
                          stockFilter,
                          sortBy,
                          true
                        )
                      }
                    />
                  }
                  renderItem={({ item, index }) => {
                const isItemActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
                return (
                  <FadeIn delay={Math.min(index, 6) * MOTION.stagger}>
                    <View style={[styles.card, !isItemActive && styles.cardInactive]}>
                      <View style={styles.cardMain}>
                        <SmartProductImage uri={item.imageUrl} style={styles.img} resizeMode="contain" />
                        <View style={styles.body}>
                          <View style={styles.badgesTop}>
                            <Text style={styles.code}>{item.categoryId}</Text>
                            {(() => {
                              const appBadge = getApprovalBadgeProps(item);
                              return (
                                <StatusChip
                                  compact
                                  tone={appBadge ? appBadge.tone : isItemActive ? 'success' : 'neutral'}
                                  label={appBadge ? appBadge.label : isItemActive ? 'Active' : 'Deactive'}
                                />
                              );
                            })()}
                          </View>
                          {item.approvalStatus === 'Rejected' && item.rejectionReason ? (
                            <View style={styles.cardRejectBox}>
                              <Ionicons name="alert-circle-outline" size={13} color="#B91C1C" />
                              <Text style={styles.rejHintTxt} numberOfLines={2}>
                                {item.rejectionReason}
                              </Text>
                            </View>
                          ) : null}
                          <Text style={styles.title} numberOfLines={2}>
                            {item.productName}
                          </Text>
                          <Text style={styles.meta} numberOfLines={1}>
                            {item.brandName}
                            {item.categoryName ? ` · ${item.categoryName}` : ''}
                          </Text>
                          <View style={styles.priceRow}>
                            <Text style={styles.price}>{formatInr(item.finalPrice)}</Text>
                            {item.discount > 0 ? (
                              <Text style={styles.discount}>{item.discount}% off</Text>
                            ) : null}
                          </View>
                          <StatusChip
                            tone={
                              item.totalStock <= 0
                                ? 'danger'
                                : item.totalStock <= LOW_STOCK_THRESHOLD
                                  ? 'warning'
                                  : 'info'
                            }
                            label={
                              item.totalStock <= 0
                                ? 'Out of stock'
                                : item.totalStock <= LOW_STOCK_THRESHOLD
                                  ? `Low stock · ${item.totalStock} left`
                                  : `${item.totalStock} in stock`
                            }
                            compact
                          />
                        </View>
                      </View>
                      {renderRowActions(item, false)}
                    </View>
                  </FadeIn>
                );
              }}
                />
              )}
            </View>

            <PaginationBar
              pageIndex={pageIndex}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              totalRecords={totalRecords}
              loadedCount={items.length}
              loading={loading}
              sticky
              onChangePage={setPageIndex}
              onChangePageSize={handleChangePageSize}
            />
          </View>
        </View>
      </View>

      {/* Tabbed Edit Modal right inside Products Page */}
      <Modal
        visible={Boolean(editing)}
        animationType="slide"
        onRequestClose={() => setEditing(null)}
      >
        {editing ? (
          <SellerProductForm
            editingProduct={editing}
            onClose={() => setEditing(null)}
            onSaved={(categoryId, updatedItem) => {
              if (updatedItem) {
                const updatedActive =
                  String(updatedItem.isActive || '').trim().toLowerCase() === 'yes';
                const matchesStatus =
                  approvalFilter !== 'all' ||
                  !((statusFilter === 'active' && !updatedActive) ||
                    (statusFilter === 'inactive' && updatedActive));
                const matchesApproval =
                  approvalFilter === 'all' ||
                  String(updatedItem.approvalStatus || '').toLowerCase() === approvalFilter;
                if (!matchesStatus || !matchesApproval) {
                  setItems((curr) => curr.filter((it) => it.categoryId !== categoryId));
                  setTotalRecords((prev) => Math.max(0, prev - 1));
                  void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, true);
                  return;
                }
                const bust = Date.now();
                const freshUrl = updatedItem.imageUrl
                  ? `${updatedItem.imageUrl}${updatedItem.imageUrl.includes('?') ? '&' : '?'}v=${bust}`
                  : updatedItem.imageUrl;
                setItems((curr) =>
                  curr.map((it) =>
                    it.categoryId === categoryId ? { ...updatedItem, imageUrl: freshUrl } : it
                  )
                );
                void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, true);
              } else {
                void loadProducts(segment, statusFilter, approvalFilter, pageIndex, pageSize, appliedSearch, stockFilter, sortBy, true);
              }
            }}
            onStatusChanged={(categoryId, nextIsActive) => {
              if (
                (statusFilter === 'active' && nextIsActive === 'No') ||
                (statusFilter === 'inactive' && nextIsActive === 'Yes')
              ) {
                setItems((curr) => curr.filter((it) => it.categoryId !== categoryId));
                setTotalRecords((prev) => Math.max(0, prev - 1));
              } else {
                setItems((curr) =>
                  curr.map((it) =>
                    it.categoryId === categoryId ? { ...it, isActive: nextIsActive } : it
                  )
                );
              }
            }}
            onDeleted={(categoryId) => {
              setItems((curr) => curr.filter((it) => it.categoryId !== categoryId));
              setTotalRecords((prev) => Math.max(0, prev - 1));
            }}
          />
        ) : null}
      </Modal>
    </>
  );

  if (onNavigateRoute) {
    return (
      <SellerPortalShell activeRoute="products" onNavigateRoute={onNavigateRoute}>
        {body}
      </SellerPortalShell>
    );
  }

  return <View style={styles.root}>{body}</View>;
};

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0, backgroundColor: COLORS.background },
  screenWrap: { flex: 1, minHeight: 0, padding: SPACING.sm },
  panelCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: SPACING.sm,
    gap: 8,
    overflow: 'hidden',
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 8,
    flexWrap: 'wrap',
    flexShrink: 0,
  },
  titleBlock: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 180,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  heading: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  totalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: '#EFF6FF',
  },
  totalBadgeTxt: { fontSize: 12, fontWeight: '800', color: '#1D4ED8' },
  statusMiniBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F1F5F9',
  },
  statusMiniTxt: { fontSize: 11.5, fontWeight: '700', color: '#334155' },

  headRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
    flexWrap: 'wrap',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  refreshBtnBusy: { opacity: 0.7 },
  refreshBtnTxt: { fontSize: 12, fontWeight: '700', color: '#0F172A' },

  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: RADIUS.sm,
    padding: 3,
    gap: 3,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  viewBtnActive: { backgroundColor: '#0F172A' },
  viewBtnTxt: { fontSize: 12, fontWeight: '700', color: '#475569' },
  viewBtnTxtActive: { color: '#FFFFFF' },

  subFilterBar: { gap: 6, flexShrink: 0 },
  amazonToolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amazonFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  amazonFilterBtnActive: { backgroundColor: '#F0FDFA', borderColor: '#0F766E' },
  amazonFilterTxt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  amazonFilterTxtActive: { color: '#0F766E' },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  filterBadgeTxt: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  activeChipsScroll: { flexGrow: 0 },
  activeChipsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filterTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  filterTagTxt: { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },
  clearAllChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F1F5F9',
  },
  clearAllChipTxt: { fontSize: 11.5, fontWeight: '700', color: '#334155' },

  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 12.5, color: '#0F172A' },

  tableFrame: {
    flex: 1,
    minHeight: 160,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.sm,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  tableBodyArea: {
    flex: 1,
    minHeight: 0,
  },

  loadingWrap: { flex: 1, paddingVertical: 32, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingTxt: { fontSize: 13, fontWeight: '600', color: '#64748B' },

  tableWrap: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
  },
  hScrollContent: {
    flexGrow: 1,
  },
  tableInnerCol: {
    flex: 1,
    minHeight: 0,
  },
  tableRowsScroll: {
    flex: 1,
    minHeight: 0,
  },
  cardsScroll: {
    flex: 1,
    minHeight: 0,
  },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#0F172A' },
  tableHeaderCell: {
    paddingHorizontal: 9,
    paddingVertical: 11,
    borderRightWidth: 1,
    borderRightColor: '#1E293B',
    justifyContent: 'center',
  },
  tableHeaderTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tableRowAlt: { backgroundColor: '#F8FAFC' },
  tableRowInactive: { opacity: 0.78 },
  tableCell: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
    justifyContent: 'center',
  },
  tableThumb: { width: 44, height: 44, borderRadius: 4, backgroundColor: '#FFFFFF' },
  codeBadge: {
    alignSelf: 'flex-start',
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tableTitle: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  tableSub: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  tableCellTxt: { fontSize: 12, color: '#1E293B', fontWeight: '500' },
  priceStrike: { fontSize: 12, color: '#64748B', textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] },
  finalGreenText: { fontSize: 12.5, color: '#16A34A', fontWeight: '800', fontVariant: ['tabular-nums'] },
  stockTxt: { fontSize: 12.5, fontWeight: '800', fontVariant: ['tabular-nums'] },

  tableActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tblEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.charcoalDark,
  },
  tblToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  tblDeleteBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cardsList: { gap: 10, padding: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardInactive: {
    opacity: 0.85,
    backgroundColor: '#FAFAFA',
    borderColor: '#D1D5DB',
  },
  cardMain: { flexDirection: 'row', gap: 12 },
  img: { width: 82, height: 96, backgroundColor: COLORS.surfaceMuted, borderRadius: RADIUS.sm },
  body: { flex: 1, gap: 4 },
  badgesTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  code: { fontSize: 11.5, fontWeight: '800', color: COLORS.warningAmber },
  title: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary, lineHeight: 19 },
  meta: { fontSize: 12, color: COLORS.textSecondary },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  price: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  discount: { fontSize: 11.5, fontWeight: '700', color: COLORS.successGreen },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  editBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.charcoalDark,
  },
  editText: { fontSize: 12, fontWeight: '800', color: COLORS.textInverse },
  toggleBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  deactivateBtn: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  activateBtn: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  toggleText: { fontSize: 12, fontWeight: '800' },
  deactivateText: { color: COLORS.warningAmber },
  activateText: { color: COLORS.successGreen },
  lockedToggleBtn: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' },
  lockedToggleText: { color: '#64748B' },
  rejHintTxt: { fontSize: 11, fontWeight: '600', color: '#B91C1C', flexShrink: 1 },
  cardRejectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  approvalQuickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  approvalPendingPill: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  approvalRejectedPill: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  approvalQuickPillActive: { borderWidth: 2, borderColor: '#0F172A' },
  approvalPendingTxt: { fontSize: 11.5, fontWeight: '800', color: '#B45309' },
  approvalRejectedTxt: { fontSize: 11.5, fontWeight: '800', color: '#B91C1C' },
  deleteBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteText: { fontSize: 12, fontWeight: '800', color: COLORS.dangerRed },
});
