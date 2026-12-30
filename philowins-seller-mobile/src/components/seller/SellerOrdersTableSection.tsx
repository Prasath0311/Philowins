import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import type { OrderLineItem } from '../../types/api.types';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { StatusChip, Timeline } from '../../ui';
import { SmartProductImage } from '../common/SmartProductImage';
import { buildOrderTimeline, getOrderStatusChip } from '../../utils/orderTimeline';
import { AmazonFilterModal, type SellerFilterSection } from './AmazonFilterModal';
import { PaginationBar } from './PaginationBar';

export type OrderPageMode = 'confirm' | 'pending';
export type ConfirmSubFilter = 'confirmed' | 'not_packed' | 'packed' | 'all_paid';

interface TableCol {
  key: string;
  label: string;
  width: number;
}

const SUMMARY_CONFIRM_COLUMNS: TableCol[] = [
  { key: 'id', label: 'ID', width: 64 },
  { key: 'image', label: 'Photo', width: 72 },
  { key: 'createdOn', label: 'Ordered On', width: 138 },
  { key: 'orderId', label: 'Order ID', width: 190 },
  { key: 'productSummary', label: 'Product', width: 225 },
  { key: 'customerSummary', label: 'Customer', width: 185 },
  { key: 'addressSummary', label: 'Delivery Address', width: 220 },
  { key: 'amount', label: 'Item Amt', width: 92 },
  { key: 'totalDeliveryCharges', label: 'Delivery', width: 88 },
  { key: 'totalAmount', label: 'Total', width: 96 },
  { key: 'paymentStatus', label: 'Payment', width: 92 },
  { key: 'packingStatus', label: 'Packing', width: 108 },
  { key: 'packingAction', label: 'Action', width: 132 },
];

const SUMMARY_PENDING_COLUMNS: TableCol[] = [
  { key: 'id', label: 'ID', width: 64 },
  { key: 'image', label: 'Photo', width: 72 },
  { key: 'createdOn', label: 'Created On', width: 138 },
  { key: 'orderId', label: 'Order ID', width: 190 },
  { key: 'productSummary', label: 'Product', width: 225 },
  { key: 'customerSummary', label: 'Customer', width: 185 },
  { key: 'addressSummary', label: 'Delivery Address', width: 220 },
  { key: 'amount', label: 'Item Amt', width: 92 },
  { key: 'totalDeliveryCharges', label: 'Delivery', width: 88 },
  { key: 'totalAmount', label: 'Total', width: 96 },
  { key: 'paymentMode', label: 'Mode', width: 108 },
  { key: 'paymentStatus', label: 'Payment', width: 92 },
];

const ALL_ORDER_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'id', label: 'ID' },
  { key: 'createdOn', label: 'Created On' },
  { key: 'orderId', label: 'Order ID' },
  { key: 'productTitle', label: 'Product Title' },
  { key: 'categoryId', label: 'Product ID' },
  { key: 'size', label: 'Size' },
  { key: 'color', label: 'Color' },
  { key: 'quantity', label: 'Qty' },
  { key: 'totalQuantity', label: 'Total Qty' },
  { key: 'productGrouping', label: 'Product Grouping' },
  { key: 'customerName', label: 'Customer Name' },
  { key: 'customerEmail', label: 'Email' },
  { key: 'customerPhone', label: 'Phone' },
  { key: 'amount', label: 'Amount' },
  { key: 'totalDeliveryCharges', label: 'Delivery Charges' },
  { key: 'totalAmount', label: 'Total Amount' },
  { key: 'paymentMode', label: 'Payment Mode' },
  { key: 'paymentStatus', label: 'Payment Status' },
  { key: 'message', label: 'Message' },
  { key: 'ownerEmail', label: 'ProductOwnerEmailId' },
  { key: 'deliveryName', label: 'Delivery Name' },
  { key: 'deliveryHouseNo', label: 'House No' },
  { key: 'deliveryCity', label: 'City' },
  { key: 'deliveryDistrict', label: 'District' },
  { key: 'deliveryState', label: 'State' },
  { key: 'deliveryCountry', label: 'Country' },
  { key: 'deliveryPincode', label: 'Pincode' },
  { key: 'packingStatus', label: 'Packing Status' },
  { key: 'packingDate', label: 'Packing Date' },
  { key: 'orderVerification', label: 'Order Verification' },
  { key: 'orderSendDate', label: 'Order Send Date' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatOrderDate(raw?: string | null): string {
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return String(raw);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mon = MONTHS[dt.getMonth()];
  const yyyy = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${dd}-${mon}-${yyyy} ${hh}:${mm}`;
}

function formatMoney2(value?: number): string {
  const num = Number(value || 0);
  return `₹ ${num.toFixed(2)}`;
}

function isRowPacked(item: OrderLineItem): boolean {
  return String(item.packingStatus || '').trim().toLowerCase() === 'packed';
}

function isCodMode(paymentMode?: string | null): boolean {
  const m = String(paymentMode || '').trim().toLowerCase();
  return m === 'cash' || m === 'cod' || m === 'cash on delivery' || m === 'cashondelivery';
}

function formatModeText(paymentMode?: string | null): string {
  if (!paymentMode) return '';
  if (isCodMode(paymentMode)) return 'COD';
  return paymentMode;
}

function formatPaymentBadge(item: OrderLineItem, isConfirm: boolean): { text: string; isCod: boolean } {
  if (item.paymentDisplayStatus) {
    return {
      text: item.paymentDisplayStatus,
      isCod: isCodMode(item.paymentMode) || item.paymentDisplayStatus.toUpperCase().startsWith('COD'),
    };
  }
  const raw = String(item.paymentStatus || '').trim();
  const upper = raw.toUpperCase();
  if (isCodMode(item.paymentMode)) {
    if (!raw || upper === 'PAID' || upper === 'CONFIRMED' || upper === 'SUCCESS') {
      return { text: 'COD', isCod: true };
    }
    if (upper === 'PENDING') {
      return { text: 'COD PENDING', isCod: true };
    }
    return { text: raw, isCod: true };
  }
  return {
    text: raw || (isConfirm ? 'PAID' : 'PENDING'),
    isCod: false,
  };
}

function formatDeliveryAddress(item: OrderLineItem): string {
  return [
    item.deliveryAddress?.houseNo,
    item.deliveryAddress?.city,
    item.deliveryAddress?.district,
    item.deliveryAddress?.state,
    item.deliveryAddress?.pincode,
  ]
    .filter(Boolean)
    .join(', ');
}

interface SellerOrdersTableSectionProps {
  mode: OrderPageMode;
  confirmSubFilter: ConfirmSubFilter;
  items: OrderLineItem[];
  totalRecords: number;
  pageIndex: number;
  pageSize: number;
  pageSizeOptions?: number[];
  paymentMode?: 'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD';
  sortBy?: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
  loading: boolean;
  refreshing?: boolean;
  busyKey?: string | null;
  activeDateFilter?: string | null;
  searchQuery: string;
  activeSearchQuery?: string | null;
  onChangeConfirmSubFilter: (sub: ConfirmSubFilter) => void;
  onChangePaymentMode?: (mode: 'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD') => void;
  onChangeSortBy?: (sort: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc') => void;
  onChangePage: (nextPage: number) => void;
  onChangePageSize?: (nextSize: number) => void;
  onChangeSearch: (next: string, immediate?: boolean) => void;
  onOpenDatePicker?: () => void;
  onSelectDate?: (isoDate: string | null) => void;
  onRefresh?: () => void;
  onClearDateFilter?: () => void;
  onClearAllFilters?: () => void;
  onTogglePacking?: (item: OrderLineItem) => void;
}

export const SellerOrdersTableSection: React.FC<SellerOrdersTableSectionProps> = ({
  mode,
  confirmSubFilter,
  items,
  totalRecords,
  pageIndex,
  pageSize,
  pageSizeOptions,
  paymentMode = 'all',
  sortBy = 'newest',
  loading,
  refreshing = false,
  busyKey,
  activeDateFilter,
  searchQuery,
  activeSearchQuery,
  onChangeConfirmSubFilter,
  onChangePaymentMode,
  onChangeSortBy,
  onChangePage,
  onChangePageSize,
  onChangeSearch,
  onOpenDatePicker,
  onSelectDate,
  onRefresh,
  onClearDateFilter,
  onClearAllFilters,
  onTogglePacking,
}) => {
  const { isTablet } = useResponsiveLayout();
  const [viewMode, setViewMode] = useState<'auto' | 'table' | 'cards'>('auto');
  const [selectedOrder, setSelectedOrder] = useState<OrderLineItem | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [tableBodyHeight, setTableBodyHeight] = useState<number>(0);
  const [tableHeaderHeight, setTableHeaderHeight] = useState<number>(38);

  const isConfirm = mode === 'confirm';
  const effectiveView: 'table' | 'cards' =
    viewMode === 'auto' ? (isTablet ? 'table' : 'cards') : viewMode;
  const columns = isConfirm ? SUMMARY_CONFIRM_COLUMNS : SUMMARY_PENDING_COLUMNS;
  const accentColor = isConfirm ? '#1E8449' : '#B93822';

  const filterSections = useMemo<SellerFilterSection[]>(() => {
    const secs: SellerFilterSection[] = [];
    if (isConfirm) {
      secs.push({
        key: 'confirmSubFilter',
        title: 'Packing Status',
        value: confirmSubFilter,
        options: [
          { id: 'confirmed', label: 'All Confirmed' },
          { id: 'not_packed', label: 'Need Packing' },
          { id: 'packed', label: 'Packed' },
          { id: 'all_paid', label: 'All Order Details' },
        ],
      });
    }
    if (onChangePaymentMode) {
      secs.push({
        key: 'paymentMode',
        title: 'Payment Mode',
        value: paymentMode,
        options: [
          { id: 'all', label: 'All Modes' },
          { id: 'cash', label: 'Cash (COD)' },
          { id: 'UPI', label: 'UPI' },
          { id: 'UPI_CREDIT_CARD', label: 'Card / UPI' },
        ],
      });
    }
    if (onChangeSortBy) {
      secs.push({
        key: 'sortBy',
        title: 'Sort Orders By',
        value: sortBy,
        options: [
          { id: 'newest', label: 'Newest First' },
          { id: 'oldest', label: 'Oldest First' },
          { id: 'amount_desc', label: 'Amount: High to Low' },
          { id: 'amount_asc', label: 'Amount: Low to High' },
        ],
      });
    }
    return secs;
  }, [isConfirm, confirmSubFilter, paymentMode, sortBy, onChangePaymentMode, onChangeSortBy]);

  const activeFilterCount =
    (isConfirm && confirmSubFilter !== 'confirmed' ? 1 : 0) +
    (activeDateFilter ? 1 : 0) +
    (paymentMode !== 'all' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const hasAnyActiveFilter = activeFilterCount > 0 || Boolean(activeSearchQuery);

  const renderPackingButton = (item: OrderLineItem, compact = false) => {
    const packed = isRowPacked(item);
    const rowBusy = busyKey === `${item.orderId}_${item.id}`;
    return (
      <TouchableOpacity
        disabled={rowBusy}
        onPress={() => onTogglePacking?.(item)}
        style={[
          compact ? styles.tablePackBtn : styles.cardPackBtn,
          packed ? styles.notPackedBtn : styles.markPackedBtn,
          rowBusy && { opacity: 0.6 },
        ]}
        activeOpacity={0.85}
      >
        {rowBusy ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <View style={styles.packBtnInner}>
            <Ionicons
              name={packed ? 'close-circle-outline' : 'checkmark-circle-outline'}
              size={14}
              color="#FFFFFF"
            />
            <Text style={styles.packActionText}>
              {packed ? 'Mark Not Packed' : 'Mark Packed'}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const getFieldText = (item: OrderLineItem, key: string): string => {
    switch (key) {
      case 'id':
        return String(item.id ?? '');
      case 'createdOn':
        return formatOrderDate(item.createdOn);
      case 'orderId':
        return item.orderId || '';
      case 'productTitle':
        return item.productTitle || '';
      case 'categoryId':
        return item.categoryId || '';
      case 'size':
        return item.size || '';
      case 'color':
        return item.color || '';
      case 'quantity':
        return String(item.quantity ?? 0);
      case 'totalQuantity':
        return item.totalQuantity || String(item.quantity ?? 0);
      case 'productGrouping':
        return item.productGrouping || '';
      case 'customerName':
        return item.customerName || '';
      case 'customerEmail':
        return item.customerEmail || '';
      case 'customerPhone':
        return item.customerPhone || '';
      case 'amount':
        return formatMoney2(item.amount);
      case 'totalDeliveryCharges':
        return formatMoney2(item.totalDeliveryCharges);
      case 'totalAmount':
        return formatMoney2(item.totalAmount);
      case 'paymentMode':
        return formatModeText(item.paymentMode);
      case 'paymentStatus':
        return formatPaymentBadge(item, isConfirm).text;
      case 'message':
        return item.message || '';
      case 'ownerEmail':
        return item.ownerEmail || '';
      case 'deliveryName':
        return item.deliveryAddress?.name || '';
      case 'deliveryHouseNo':
        return item.deliveryAddress?.houseNo || '';
      case 'deliveryCity':
        return item.deliveryAddress?.city || '';
      case 'deliveryDistrict':
        return item.deliveryAddress?.district || '';
      case 'deliveryState':
        return item.deliveryAddress?.state || '';
      case 'deliveryCountry':
        return item.deliveryAddress?.country || '';
      case 'deliveryPincode':
        return item.deliveryAddress?.pincode || '';
      case 'packingStatus':
        return item.packingStatus || '';
      case 'packingDate':
        return item.packingDate || '';
      case 'orderVerification':
        return item.orderVerification || '';
      case 'orderSendDate':
        return item.orderSendDate || '';
      default:
        return '';
    }
  };

  return (
    <View style={styles.card}>
      {/* Compact Amazon-Style Search + Single Filter Button Bar */}
      <View style={styles.amazonTopRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color="#64748B" />
          <TextInput
            value={searchQuery}
            onChangeText={(txt) => onChangeSearch(txt, false)}
            onSubmitEditing={() => onChangeSearch(searchQuery, true)}
            returnKeyType="search"
            placeholder="Search Order ID, SKU, customer, phone..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => onChangeSearch('', true)}>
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

        {isTablet ? (
          <View style={styles.viewSwitch}>
            {(['table', 'cards'] as const).map((vm) => (
              <TouchableOpacity
                key={vm}
                onPress={() => setViewMode(vm)}
                style={[styles.viewBtn, effectiveView === vm && styles.viewBtnActive]}
              >
                <Ionicons
                  name={vm === 'table' ? 'grid-outline' : 'list-outline'}
                  size={15}
                  color={effectiveView === vm ? '#FFFFFF' : '#475569'}
                />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </View>

      {/* Active Filter Tags (shown only when user has applied filters) */}
      {hasAnyActiveFilter ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.activeChipsScroll}
          contentContainerStyle={styles.activeFiltersRow}
        >
          {isConfirm && confirmSubFilter !== 'confirmed' ? (
            <TouchableOpacity
              onPress={() => onChangeConfirmSubFilter('confirmed')}
              style={styles.filterTag}
            >
              <Text style={styles.filterTagTxt}>
                {confirmSubFilter === 'not_packed'
                  ? 'Need Packing'
                  : confirmSubFilter === 'packed'
                    ? 'Packed'
                    : 'All Order Details'}
              </Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {activeDateFilter ? (
            <TouchableOpacity onPress={onClearDateFilter} style={styles.filterTag}>
              <Ionicons name="calendar-outline" size={12} color="#1D4ED8" />
              <Text style={styles.filterTagTxt}>{activeDateFilter}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {paymentMode !== 'all' && onChangePaymentMode ? (
            <TouchableOpacity onPress={() => onChangePaymentMode('all')} style={styles.filterTag}>
              <Text style={styles.filterTagTxt}>Pay: {formatModeText(paymentMode) || paymentMode}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {sortBy !== 'newest' && onChangeSortBy ? (
            <TouchableOpacity onPress={() => onChangeSortBy('newest')} style={styles.filterTag}>
              <Text style={styles.filterTagTxt}>Sort: {sortBy.replace('_', ' ')}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {activeSearchQuery ? (
            <TouchableOpacity onPress={() => onChangeSearch('', true)} style={styles.filterTag}>
              <Ionicons name="search-outline" size={12} color="#1D4ED8" />
              <Text style={styles.filterTagTxt}>&quot;{activeSearchQuery}&quot;</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {onClearAllFilters ? (
            <TouchableOpacity onPress={onClearAllFilters} style={styles.clearAllChip}>
              <Text style={styles.clearAllChipTxt}>Clear all</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      ) : null}

      <AmazonFilterModal
        visible={filterOpen}
        title={isConfirm ? 'Filter Confirm Orders' : 'Filter Pending Orders'}
        sections={filterSections}
        dateConfig={
          onOpenDatePicker && onSelectDate
            ? {
                title: 'Order Date',
                selectedDate: activeDateFilter || null,
                onOpenCalendar: onOpenDatePicker,
                onQuickDate: onSelectDate,
              }
            : undefined
        }
        onApply={(next) => {
          if (isConfirm && next.confirmSubFilter) {
            onChangeConfirmSubFilter(next.confirmSubFilter as ConfirmSubFilter);
          }
          if (onChangePaymentMode && next.paymentMode) {
            onChangePaymentMode(
              next.paymentMode as 'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD'
            );
          }
          if (onChangeSortBy && next.sortBy) {
            onChangeSortBy(
              next.sortBy as 'newest' | 'oldest' | 'amount_desc' | 'amount_asc'
            );
          }
        }}
        onResetAll={() => onClearAllFilters?.()}
        onClose={() => setFilterOpen(false)}
      />

      {/* Fixed Table Frame: ONLY table body scrolls; sticky header + compact bottom paginator */}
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
              <ActivityIndicator size="large" color={accentColor} />
              <Text style={styles.loadingHint}>
                Loading {isConfirm ? 'Confirm Orders' : 'Pending Orders'}...
              </Text>
            </View>
          ) : items.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={34} color="#94A3B8" />
              <Text style={styles.emptyTitle}>
                {isConfirm ? 'No confirmed orders found' : 'No pending orders found'}
              </Text>
              <Text style={styles.emptySub}>
                {activeDateFilter || activeSearchQuery
                  ? 'No orders matched your current filters.'
                  : 'Orders matching this status will appear here.'}
              </Text>
              {(activeDateFilter || activeSearchQuery) && onClearAllFilters ? (
                <TouchableOpacity onPress={onClearAllFilters} style={styles.resetFiltersBtn}>
                  <Text style={styles.resetFiltersTxt}>Reset Filters</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : effectiveView === 'table' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              style={styles.tableWrap}
              contentContainerStyle={styles.hScrollContent}
            >
              <View style={styles.tableInnerCol}>
                <View
                  style={[styles.tableHeaderRow, { backgroundColor: accentColor }]}
                  onLayout={(e) => {
                    const next = Math.round(e.nativeEvent.layout.height);
                    if (next > 0 && next !== tableHeaderHeight) {
                      setTableHeaderHeight(next);
                    }
                  }}
                >
                  {columns.map((col) => (
                    <View key={col.key} style={[styles.tableHeaderCell, { width: col.width }]}>
                      <Text style={styles.tableHeaderTxt} numberOfLines={1}>
                        {col.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <FlatList
                  data={items}
                  keyExtractor={(item, idx) => `${item.orderId}_${item.id}_${idx}`}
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
                    onRefresh ? (
                      <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    ) : undefined
                  }
                  renderItem={({ item, index: idx }) => {
                    const packed = isRowPacked(item);
                    const variantText = [
                      item.categoryId,
                      item.size ? `Size ${item.size}` : '',
                      item.color,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <TouchableOpacity
                        onPress={() => setSelectedOrder(item)}
                        activeOpacity={0.86}
                        style={[styles.tableRow, idx % 2 === 1 && styles.tableRowAlt]}
                      >
                        {columns.map((col) => {
                          if (col.key === 'image') {
                            return (
                              <View
                                key={col.key}
                                style={[styles.tableCell, { width: col.width, alignItems: 'center' }]}
                              >
                                <SmartProductImage
                                  uri={item.imageUrl}
                                  style={styles.thumbImg}
                                  resizeMode="contain"
                                  fallbackIconSize={20}
                                />
                              </View>
                            );
                          }
                          if (col.key === 'orderId') {
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <Text style={styles.tableOrderId} numberOfLines={1}>
                                  {item.orderId}
                                </Text>
                                {item.message ? (
                                  <Text style={styles.tableSubTxt} numberOfLines={1}>
                                    {item.message}
                                  </Text>
                                ) : null}
                              </View>
                            );
                          }
                          if (col.key === 'productSummary') {
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <Text style={styles.tablePrimaryTxt} numberOfLines={1}>
                                  {item.productTitle}
                                </Text>
                                <Text style={styles.tableSubTxt} numberOfLines={1}>
                                  {variantText}
                                </Text>
                              </View>
                            );
                          }
                          if (col.key === 'customerSummary') {
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <Text style={styles.tablePrimaryTxt} numberOfLines={1}>
                                  {item.deliveryAddress?.name || item.customerName || 'Customer'}
                                </Text>
                                <Text style={styles.tableSubTxt} numberOfLines={1}>
                                  {item.customerPhone || item.customerEmail || '-'}
                                </Text>
                              </View>
                            );
                          }
                          if (col.key === 'addressSummary') {
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <Text style={styles.tableAddrTxt} numberOfLines={2}>
                                  {formatDeliveryAddress(item) || '-'}
                                </Text>
                              </View>
                            );
                          }
                          if (col.key === 'paymentStatus') {
                            const badge = formatPaymentBadge(item, isConfirm);
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <View
                                  style={[
                                    styles.statusPill,
                                    badge.isCod
                                      ? styles.codPill
                                      : isConfirm
                                        ? styles.paidPill
                                        : styles.pendingPill,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.statusPillTxt,
                                      badge.isCod
                                        ? styles.codPillTxt
                                        : isConfirm
                                          ? styles.paidPillTxt
                                          : styles.pendingPillTxt,
                                    ]}
                                  >
                                    {badge.text}
                                  </Text>
                                </View>
                              </View>
                            );
                          }
                          if (col.key === 'packingStatus') {
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <View
                                  style={[
                                    styles.statusPill,
                                    packed ? styles.packedPill : styles.unpackedPill,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.statusPillTxt,
                                      packed ? styles.packedPillTxt : styles.unpackedPillTxt,
                                    ]}
                                  >
                                    {packed ? 'Packed' : item.packingStatus || 'Not Packed'}
                                  </Text>
                                </View>
                              </View>
                            );
                          }
                          if (col.key === 'packingAction') {
                            return (
                              <View
                                key={col.key}
                                style={[styles.tableCell, { width: col.width, alignItems: 'center' }]}
                              >
                                {renderPackingButton(item, true)}
                              </View>
                            );
                          }
                          if (
                            col.key === 'amount' ||
                            col.key === 'totalDeliveryCharges' ||
                            col.key === 'totalAmount'
                          ) {
                            const val =
                              col.key === 'amount'
                                ? formatMoney2(item.amount)
                                : col.key === 'totalDeliveryCharges'
                                  ? formatMoney2(item.totalDeliveryCharges)
                                  : formatMoney2(item.totalAmount);
                            return (
                              <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                                <Text
                                  style={[
                                    styles.tableMoneyTxt,
                                    col.key === 'totalAmount' && styles.tableMoneyStrong,
                                  ]}
                                  numberOfLines={1}
                                >
                                  {val}
                                </Text>
                              </View>
                            );
                          }
                          return (
                            <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                              <Text style={styles.cellText} numberOfLines={1}>
                                {getFieldText(item, col.key) || '-'}
                              </Text>
                            </View>
                          );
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
              keyExtractor={(item, idx) => `${item.orderId}_${item.id}_${idx}`}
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
                onRefresh ? (
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                ) : undefined
              }
              renderItem={({ item }) => {
                const packed = isRowPacked(item);
                const fullAddress = formatDeliveryAddress(item);
                const buyerName = item.deliveryAddress?.name || item.customerName || 'Customer';

                return (
                  <TouchableOpacity
                    onPress={() => setSelectedOrder(item)}
                    activeOpacity={0.9}
                    style={[styles.orderCard, { borderLeftColor: accentColor }]}
                  >
                    {/* Band 1: Order ID + Status */}
                    <View style={styles.cardHeaderBand}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardOrderId} selectable>
                          {item.orderId}
                        </Text>
                        <Text style={styles.cardTimestamp}>
                          Line #{item.id} · {formatOrderDate(item.createdOn)}
                        </Text>
                      </View>

                      <View style={styles.cardBadgesRight}>
                        {(() => {
                          const badge = formatPaymentBadge(item, isConfirm);
                          return (
                            <View
                              style={[
                                styles.statusPill,
                                badge.isCod
                                  ? styles.codPill
                                  : isConfirm
                                    ? styles.paidPill
                                    : styles.pendingPill,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusPillTxt,
                                  badge.isCod
                                    ? styles.codPillTxt
                                    : isConfirm
                                      ? styles.paidPillTxt
                                      : styles.pendingPillTxt,
                                ]}
                              >
                                {badge.text}
                              </Text>
                            </View>
                          );
                        })()}
                        {isConfirm ? (
                          <View
                            style={[
                              styles.statusPill,
                              packed ? styles.packedPill : styles.unpackedPill,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillTxt,
                                packed ? styles.packedPillTxt : styles.unpackedPillTxt,
                              ]}
                            >
                              {packed ? 'Packed' : 'Not Packed'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {/* Band 2: Product Thumbnail & Variant */}
                    <View style={styles.cardProductBand}>
                      <SmartProductImage
                        uri={item.imageUrl}
                        style={styles.mobileThumb}
                        resizeMode="contain"
                      />
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={styles.mobileTitle} numberOfLines={2}>
                          {item.productTitle}
                        </Text>
                        <View style={styles.variantRow}>
                          <View style={styles.skuChip}>
                            <Text style={styles.skuChipTxt}>{item.categoryId}</Text>
                          </View>
                          {item.size ? (
                            <Text style={styles.variantText}>Size {item.size}</Text>
                          ) : null}
                          {item.color ? (
                            <Text style={styles.variantText}>· {item.color}</Text>
                          ) : null}
                          <Text style={styles.variantText}>
                            · Qty {item.totalQuantity || item.quantity}
                          </Text>
                        </View>
                        {item.paymentMode ? (
                          <Text style={styles.payModeTxt}>
                            Mode: {formatModeText(item.paymentMode)}
                            {item.message ? ` · ${item.message}` : ''}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    {/* Band 3: Aligned 3-Column Pricing Grid */}
                    <View style={styles.metricsStrip}>
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel}>Item</Text>
                        <Text style={styles.metricValue}>{formatMoney2(item.amount)}</Text>
                      </View>
                      <View style={styles.metricDivider} />
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel}>Delivery</Text>
                        <Text style={styles.metricValue}>
                          {formatMoney2(item.totalDeliveryCharges)}
                        </Text>
                      </View>
                      <View style={styles.metricDivider} />
                      <View style={styles.metricCell}>
                        <Text style={styles.metricLabel}>Order Total</Text>
                        <Text style={[styles.metricValue, styles.metricTotalValue]}>
                          {formatMoney2(item.totalAmount)}
                        </Text>
                      </View>
                    </View>

                    {/* Band 4: Customer & Delivery Address */}
                    <View style={styles.customerBox}>
                      <View style={styles.customerRow}>
                        <Ionicons name="person-outline" size={14} color="#475569" />
                        <Text style={styles.customerName} numberOfLines={1}>
                          {buyerName}
                          {item.customerPhone ? ` · ${item.customerPhone}` : ''}
                        </Text>
                      </View>
                      {item.customerEmail ? (
                        <View style={styles.customerRow}>
                          <Ionicons name="mail-outline" size={13} color="#64748B" />
                          <Text style={styles.emailSub} numberOfLines={1}>
                            {item.customerEmail}
                          </Text>
                        </View>
                      ) : null}
                      {fullAddress ? (
                        <View style={styles.customerRow}>
                          <Ionicons name="location-outline" size={14} color="#64748B" />
                          <Text style={styles.addrLine} numberOfLines={2}>
                            {fullAddress}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Band 5: Footer Action Row */}
                    <View style={styles.mobileFooter}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.packMeta}>
                          {item.packingDate ? `Packed on ${item.packingDate}` : 'Tap card for all details'}
                        </Text>
                      </View>
                      {isConfirm ? (
                        renderPackingButton(item, false)
                      ) : (
                        <View style={styles.viewDetailsPill}>
                          <Text style={styles.viewDetailsTxt}>Details</Text>
                          <Ionicons name="chevron-forward" size={14} color="#1E293B" />
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>

        <PaginationBar
          pageIndex={pageIndex}
          pageSize={pageSize}
          pageSizeOptions={pageSizeOptions}
          totalRecords={totalRecords}
          loadedCount={items.length}
          loading={loading}
          sticky
          onChangePage={onChangePage}
          onChangePageSize={onChangePageSize}
        />
      </View>

      {/* Full Order Details + Progress Modal */}
      <Modal
        visible={Boolean(selectedOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrder(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedOrder(null)} />
        {selectedOrder ? (
          <View style={styles.modalSheet}>
            <View style={styles.grabber} />
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
              <View style={styles.modalHead}>
                <Text style={styles.modalTitle}>Order #{selectedOrder.orderId}</Text>
                <StatusChip
                  tone={getOrderStatusChip(selectedOrder).tone}
                  label={getOrderStatusChip(selectedOrder).label}
                />
              </View>

              <Text style={styles.modalProduct}>{selectedOrder.productTitle}</Text>

              {ALL_ORDER_FIELDS.map((field) => {
                const val = getFieldText(selectedOrder, field.key);
                if (!val) return null;
                return (
                  <View key={field.key} style={styles.specRow}>
                    <Text style={styles.specKey}>{field.label}</Text>
                    <Text style={styles.specVal}>{val}</Text>
                  </View>
                );
              })}

              <Text style={styles.timelineTitle}>Order Progress</Text>
              <Timeline steps={buildOrderTimeline(selectedOrder)} />
            </ScrollView>

            <View style={styles.modalFooterBtns}>
              {isConfirm && onTogglePacking ? (
                <View style={{ flex: 1 }}>
                  <TouchableOpacity
                    disabled={busyKey === `${selectedOrder.orderId}_${selectedOrder.id}`}
                    onPress={() => {
                      const nextPacked = !isRowPacked(selectedOrder);
                      onTogglePacking(selectedOrder);
                      setSelectedOrder({
                        ...selectedOrder,
                        packingStatus: nextPacked ? 'Packed' : 'Not Packed',
                      });
                    }}
                    style={[
                      styles.modalPackBtn,
                      isRowPacked(selectedOrder) ? styles.notPackedBtn : styles.markPackedBtn,
                    ]}
                  >
                    <Text style={styles.packActionText}>
                      {isRowPacked(selectedOrder) ? 'Mark Not Packed' : 'Mark Packed'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <TouchableOpacity
                onPress={() => setSelectedOrder(null)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseTxt}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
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
    gap: 8,
    flexWrap: 'wrap',
    flexShrink: 0,
  },
  amazonTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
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
  amazonFilterBtnActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0F766E',
  },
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
  activeChipsScroll: { flexGrow: 0, flexShrink: 0 },
  activeFiltersRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 1 },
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
  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: RADIUS.sm,
    padding: 3,
    gap: 2,
  },
  viewBtn: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 4 },
  viewBtnActive: { backgroundColor: '#0F172A' },

  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
  tableBodyArea: { flex: 1, minHeight: 0 },
  loadingWrap: { flex: 1, paddingVertical: 32, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingHint: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  emptyState: { flex: 1, paddingVertical: 30, alignItems: 'center', justifyContent: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 420 },
  resetFiltersBtn: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: '#0F172A',
  },
  resetFiltersTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  tableWrap: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
  },
  hScrollContent: { flexGrow: 1 },
  tableInnerCol: { flex: 1, minHeight: 0 },
  tableRowsScroll: { flex: 1, minHeight: 0 },
  cardsScroll: { flex: 1, minHeight: 0 },
  tableHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  tableHeaderCell: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
  },
  tableHeaderTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tableRowAlt: { backgroundColor: '#F8FAFC' },
  tableCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRightWidth: 1,
    borderRightColor: '#F1F5F9',
    justifyContent: 'center',
  },
  thumbImg: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cellText: { fontSize: 12.5, color: '#1E293B', fontWeight: '500' },
  tableOrderId: { fontSize: 12, fontWeight: '800', color: '#0F766E' },
  tablePrimaryTxt: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  tableSubTxt: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  tableAddrTxt: { fontSize: 11.5, color: '#475569', lineHeight: 16 },
  tableMoneyTxt: { fontSize: 12.5, fontWeight: '700', color: '#1E293B', fontVariant: ['tabular-nums'] },
  tableMoneyStrong: { color: '#0F172A', fontWeight: '900' },

  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    alignSelf: 'flex-start',
  },
  statusPillTxt: { fontSize: 11, fontWeight: '800' },
  paidPill: { backgroundColor: '#DCFCE7' },
  paidPillTxt: { color: '#166534' },
  codPill: { backgroundColor: '#E0F2FE' },
  codPillTxt: { color: '#0369A1' },
  pendingPill: { backgroundColor: '#FEE2E2' },
  pendingPillTxt: { color: '#991B1B' },
  packedPill: { backgroundColor: '#DBEAFE' },
  packedPillTxt: { color: '#1D4ED8' },
  unpackedPill: { backgroundColor: '#FEF3C7' },
  unpackedPillTxt: { color: '#B45309' },

  tablePackBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    minWidth: 114,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPackBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markPackedBtn: { backgroundColor: '#1E8449' },
  notPackedBtn: { backgroundColor: '#DC2626' },
  packBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  packActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  cardsList: { gap: 12, padding: 10 },
  orderCard: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderRadius: RADIUS.md,
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 10,
  },
  cardHeaderBand: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
  },
  cardOrderId: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  cardTimestamp: { fontSize: 11.5, color: '#64748B', marginTop: 1 },
  cardBadgesRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' },

  cardProductBand: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  mobileThumb: {
    width: 66,
    height: 72,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  mobileTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', lineHeight: 19 },
  variantRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  skuChip: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  skuChipTxt: { fontSize: 11, fontWeight: '800', color: '#92400E' },
  variantText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  payModeTxt: { fontSize: 11.5, color: '#64748B' },

  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  metricCell: { flex: 1, alignItems: 'center', gap: 2 },
  metricDivider: { width: 1, height: 24, backgroundColor: '#CBD5E1' },
  metricLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B', textTransform: 'uppercase' },
  metricValue: { fontSize: 13, fontWeight: '800', color: '#0F172A', fontVariant: ['tabular-nums'] },
  metricTotalValue: { color: '#166534' },

  customerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.sm,
    padding: 9,
    gap: 4,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  customerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  customerName: { flex: 1, fontSize: 12.5, fontWeight: '700', color: '#1E293B' },
  emailSub: { flex: 1, fontSize: 11.5, color: '#1D4ED8', fontWeight: '600' },
  addrLine: { flex: 1, fontSize: 12, color: '#475569', lineHeight: 17 },

  mobileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  packMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  viewDetailsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  viewDetailsTxt: { fontSize: 12, fontWeight: '700', color: '#1E293B' },

  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  grabber: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    marginBottom: 12,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', flex: 1 },
  modalProduct: { fontSize: 14.5, fontWeight: '700', color: '#1E293B', marginVertical: 10 },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  specKey: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  specVal: { fontSize: 12.5, fontWeight: '600', color: '#0F172A', flex: 1, textAlign: 'right' },
  timelineTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', marginTop: 14, marginBottom: 4 },
  modalFooterBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  modalPackBtn: {
    minHeight: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtn: {
    minWidth: 110,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.charcoalDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  modalCloseTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
});
