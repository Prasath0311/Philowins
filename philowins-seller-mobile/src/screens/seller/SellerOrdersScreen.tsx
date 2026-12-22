import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sellerApi } from '../../api/endpoints';
import { SellerPortalShell, type SellerRouteKey } from '../../components/seller/SellerPortalShell';
import { CalendarDatePickerModal } from '../../components/seller/CalendarDatePickerModal';
import {
  SellerOrdersTableSection,
  type ConfirmSubFilter,
  type OrderPageMode,
} from '../../components/seller/SellerOrdersTableSection';
import { ErrorView } from '../../components/common/StateViews';
import { RADIUS, SPACING } from '../../theme/tokens';
import type { OrderLineItem } from '../../types/api.types';
import { useToast } from '../../ui';
import { showAlert } from '../../utils/alert';

export type { OrderPageMode };
export type OrderFilter = 'all_paid' | 'confirmed' | 'pending' | 'not_packed' | 'packed';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;

function isoToDisplay(isoDate: string | null): string {
  if (!isoDate) return 'Filter by Date';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return 'Filter by Date';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export const SellerOrdersScreen: React.FC<{
  initialMode?: OrderPageMode;
  onNavigateRoute: (route: SellerRouteKey) => void;
}> = ({ initialMode = 'confirm', onNavigateRoute }) => {
  const [mode, setMode] = useState<OrderPageMode>(initialMode);
  const [confirmSubFilter, setConfirmSubFilter] = useState<ConfirmSubFilter>('confirmed');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dateModalOpen, setDateModalOpen] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [paymentMode, setPaymentMode] = useState<'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'amount_desc' | 'amount_asc'>('newest');
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [items, setItems] = useState<OrderLineItem[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const ordersReqIdRef = useRef(0);
  const toast = useToast();

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
      setPageIndex(1);
    }
  }, [initialMode]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(trimmed);
      setPageIndex(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  const effectiveFilter: OrderFilter = mode === 'pending' ? 'pending' : confirmSubFilter;

  const loadOrders = useCallback(
    async (
      filterVal: OrderFilter,
      page: number,
      limit: number,
      dateStr: string | null,
      searchStr: string,
      payMode: 'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD',
      sortVal: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc',
      isRefresh = false
    ) => {
      const reqId = ++ordersReqIdRef.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await sellerApi.listOrders(
          filterVal,
          page,
          limit,
          dateStr || undefined,
          searchStr || undefined,
          { paymentMode: payMode, sortBy: sortVal }
        );
        if (reqId !== ordersReqIdRef.current) return;
        const nextTotal = Number(res.totalRecords || 0);
        const maxPages = Math.max(1, Math.ceil(nextTotal / limit));
        if (page > maxPages) {
          setPageIndex(maxPages);
          return;
        }
        setItems(res.items || []);
        setTotalRecords(nextTotal);
      } catch (err) {
        if (reqId === ordersReqIdRef.current) {
          setError((err as Error).message || 'Could not load orders.');
        }
      } finally {
        if (reqId === ordersReqIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadOrders(
      effectiveFilter,
      pageIndex,
      pageSize,
      selectedDate,
      appliedSearch,
      paymentMode,
      sortBy,
      false
    );
  }, [effectiveFilter, pageIndex, pageSize, selectedDate, appliedSearch, paymentMode, sortBy, loadOrders]);

  const handleChangePageSize = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(1);
  }, []);

  const handleTogglePacking = async (item: OrderLineItem) => {
    const currentlyPacked = String(item.packingStatus || '').trim().toLowerCase() === 'packed';
    const nextStatus: 'Packed' | 'Not Packed' = currentlyPacked ? 'Not Packed' : 'Packed';
    const lockKey = `${item.orderId}_${item.id}`;
    setBusyKey(lockKey);
    try {
      const updated = await sellerApi.updateOrderPacking(item.orderId, nextStatus, item.id);
      setItems((curr) =>
        curr.map((row) =>
          row.id === item.id && row.orderId === item.orderId
            ? {
              ...row,
              packingStatus: updated.packingStatus,
              packingDate: updated.packingDate,
            }
            : row
        )
      );
      toast.success(
        `${item.orderId} marked ${updated.packingStatus === 'Packed' ? 'Packed' : 'Not Packed'}`
      );
      if (effectiveFilter === 'not_packed' && updated.packingStatus === 'Packed') {
        setItems((curr) => curr.filter((row) => !(row.id === item.id && row.orderId === item.orderId)));
        setTotalRecords((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      showAlert('Packing Update Failed', (err as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangeSearch = (next: string, immediate = false) => {
    setSearchInput(next);
    if (immediate) {
      setAppliedSearch(next.trim());
      setPageIndex(1);
    }
  };

  const handleClearAllFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setSelectedDate(null);
    setPaymentMode('all');
    setSortBy('newest');
    if (mode === 'confirm') setConfirmSubFilter('confirmed');
    setPageIndex(1);
  };

  const handleShellRoute = (route: SellerRouteKey) => {
    if (route === 'confirm_orders') {
      setMode('confirm');
      setPageIndex(1);
      return;
    }
    if (route === 'pending_orders') {
      setMode('pending');
      setPageIndex(1);
      return;
    }
    onNavigateRoute(route);
  };

  return (
    <SellerPortalShell
      activeRoute={mode === 'pending' ? 'pending_orders' : 'confirm_orders'}
      onNavigateRoute={handleShellRoute}
    >
      <View style={styles.screenRoot}>
        {/* Fixed Header Row */}
        <View style={styles.overviewCard}>
          <View style={styles.overviewTop}>
            <View style={styles.titleBlock}>
              <Text style={styles.overviewTitle}>Order Over view</Text>
              <Text style={styles.breadcrumb}>
                Home &gt; <Text style={styles.breadcrumbActive}>Orders</Text>
              </Text>
            </View>

            <View style={styles.headerControls}>
              {/* Mode Toggle */}
              <View style={styles.modeSegmented}>
                <TouchableOpacity
                  onPress={() => {
                    setMode('confirm');
                    setPageIndex(1);
                  }}
                  style={[styles.modePill, mode === 'confirm' && styles.modePillConfirm]}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={15}
                    color={mode === 'confirm' ? '#FFFFFF' : '#166534'}
                  />
                  <Text
                    style={[styles.modePillTxt, mode === 'confirm' && styles.modePillTxtActive]}
                  >
                    Confirm
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMode('pending');
                    setPageIndex(1);
                  }}
                  style={[styles.modePill, mode === 'pending' && styles.modePillPending]}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name="time-outline"
                    size={15}
                    color={mode === 'pending' ? '#FFFFFF' : '#991B1B'}
                  />
                  <Text
                    style={[styles.modePillTxt, mode === 'pending' && styles.modePillTxtActive]}
                  >
                    Pending
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Calendar Date Filter */}
              <View style={styles.dateGroup}>
                <TouchableOpacity
                  onPress={() => setDateModalOpen(true)}
                  style={[styles.dateBtn, Boolean(selectedDate) && styles.dateBtnActive]}
                  activeOpacity={0.82}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={selectedDate ? '#1D4ED8' : '#334155'}
                  />
                  <Text style={[styles.dateBtnTxt, Boolean(selectedDate) && styles.dateBtnTxtActive]}>
                    {isoToDisplay(selectedDate)}
                  </Text>
                </TouchableOpacity>

                {selectedDate ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedDate(null);
                      setPageIndex(1);
                    }}
                    style={styles.clearDateBtn}
                    hitSlop={6}
                  >
                    <Ionicons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </View>
        </View>

        {error && !loading && items.length === 0 ? (
          <View style={styles.errorContainer}>
            <ErrorView
              message={error}
              onRetry={() =>
                void loadOrders(
                  effectiveFilter,
                  pageIndex,
                  pageSize,
                  selectedDate,
                  appliedSearch,
                  paymentMode,
                  sortBy,
                  false
                )
              }
            />
          </View>
        ) : (
          <View style={styles.tableHost}>
            <SellerOrdersTableSection
              mode={mode}
              confirmSubFilter={confirmSubFilter}
              items={items}
              totalRecords={totalRecords}
              pageIndex={pageIndex}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              paymentMode={paymentMode}
              sortBy={sortBy}
              loading={loading}
              refreshing={refreshing}
              busyKey={busyKey}
              activeDateFilter={selectedDate}
              searchQuery={searchInput}
              activeSearchQuery={appliedSearch || null}
              onChangeConfirmSubFilter={(sub) => {
                setConfirmSubFilter(sub);
                setPageIndex(1);
              }}
              onChangePaymentMode={(pm) => {
                setPaymentMode(pm);
                setPageIndex(1);
              }}
              onChangeSortBy={(so) => {
                setSortBy(so);
                setPageIndex(1);
              }}
              onChangePage={setPageIndex}
              onChangePageSize={handleChangePageSize}
              onChangeSearch={handleChangeSearch}
              onRefresh={() =>
                void loadOrders(
                  effectiveFilter,
                  pageIndex,
                  pageSize,
                  selectedDate,
                  appliedSearch,
                  paymentMode,
                  sortBy,
                  true
                )
              }
              onClearDateFilter={() => {
                setSelectedDate(null);
                setPageIndex(1);
              }}
              onClearAllFilters={handleClearAllFilters}
              onTogglePacking={(it) => void handleTogglePacking(it)}
            />
          </View>
        )}
      </View>

      <CalendarDatePickerModal
        visible={dateModalOpen}
        title="Filter Orders by Date"
        selectedDate={selectedDate}
        allowClear
        onSelectDate={(iso) => {
          setSelectedDate(iso);
          setPageIndex(1);
        }}
        onClear={() => {
          setSelectedDate(null);
          setPageIndex(1);
        }}
        onClose={() => setDateModalOpen(false)}
      />
    </SellerPortalShell>
  );
};

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    minHeight: 0,
    padding: SPACING.sm,
    gap: 8,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  tableHost: {
    flex: 1,
    minHeight: 0,
  },
  overviewCard: {
    flexShrink: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  overviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  titleBlock: { gap: 2 },
  overviewTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  breadcrumb: { fontSize: 12.5, color: '#64748B', fontWeight: '600' },
  breadcrumbActive: { color: '#2563EB', fontWeight: '700' },

  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  modeSegmented: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: RADIUS.md,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  modePillConfirm: { backgroundColor: '#1E8449' },
  modePillPending: { backgroundColor: '#B93822' },
  modePillTxt: { fontSize: 13, fontWeight: '700', color: '#334155' },
  modePillTxtActive: { color: '#FFFFFF', fontWeight: '800' },

  dateGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dateBtn: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dateBtnActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#EFF6FF',
  },
  dateBtnTxt: { fontSize: 13, fontWeight: '700', color: '#334155' },
  dateBtnTxtActive: { color: '#1D4ED8' },
  clearDateBtn: {
    width: 34,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
