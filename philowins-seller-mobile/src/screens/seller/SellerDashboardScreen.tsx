import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { sellerApi } from '../../api/endpoints';
import { SellerPortalShell, type SellerRouteKey } from '../../components/seller/SellerPortalShell';
import { SellerDateFilterControl } from '../../components/seller/SellerDateFilterControl';
import { ErrorView } from '../../components/common/StateViews';
import {
  SellerActiveProductsSection,
  type CategoryTabDef,
} from '../../components/seller/SellerActiveProductsSection';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type {
  SellerDashboardResponse,
  SellerProductSummary,
  SellerSegmentFilter,
} from '../../types/api.types';
import { Skeleton, SkeletonGroup, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;

export const SellerDashboardScreen: React.FC<{
  onNavigateRoute: (route: SellerRouteKey) => void;
}> = ({ onNavigateRoute }) => {
  const { width, isTablet } = useResponsiveLayout();
  const isWide = width >= 980;

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [filterProductsByDate, setFilterProductsByDate] = useState<boolean>(false);

  const [dashData, setDashData] = useState<SellerDashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState<boolean>(true);
  const [dashError, setDashError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const toast = useToast();

  const [selectedCategory, setSelectedCategory] = useState<SellerSegmentFilter>('all');
  const [pageIndex, setPageIndex] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [stockStatus, setStockStatus] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'stock_asc'>('newest');
  const [searchInput, setSearchInput] = useState<string>('');
  const [appliedSearch, setAppliedSearch] = useState<string>('');
  const [products, setProducts] = useState<SellerProductSummary[]>([]);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [productsLoading, setProductsLoading] = useState<boolean>(true);
  const productsReqIdRef = useRef<number>(0);

  const loadDashboard = useCallback(async (dateStr: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setDashLoading(true);
    setDashError(null);
    try {
      const res = await sellerApi.getDashboard(dateStr);
      setDashData(res);
    } catch (err) {
      const msg = (err as Error).message || 'Could not load dashboard metrics.';
      setDashError(msg);
      if (isRefresh) showAlert('Dashboard Error', msg);
    } finally {
      setDashLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadProducts = useCallback(
    async (
      seg: SellerSegmentFilter,
      page: number,
      limit: number,
      dateFilter?: string,
      searchFilter?: string,
      stock: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' = 'all',
      sort: 'newest' | 'price_asc' | 'price_desc' | 'stock_asc' = 'newest'
    ) => {
      const reqId = ++productsReqIdRef.current;
      setProductsLoading(true);
      try {
        const res = await sellerApi.listProducts(
          seg,
          page,
          limit,
          dateFilter,
          'active',
          searchFilter,
          { stockStatus: stock, sortBy: sort }
        );
        if (reqId !== productsReqIdRef.current) return;
        const nextTotal = Number(res.totalRecords || 0);
        const maxPages = Math.max(1, Math.ceil(nextTotal / limit));
        if (page > maxPages) {
          setPageIndex(maxPages);
          return;
        }
        setProducts(res.items || []);
        setTotalProducts(nextTotal);
      } catch (err) {
        if (reqId === productsReqIdRef.current) {
          showAlert('Products Load Error', (err as Error).message);
        }
      } finally {
        if (reqId === productsReqIdRef.current) {
          setProductsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadDashboard(selectedDate, false);
  }, [selectedDate, loadDashboard]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch) return;
    const timer = setTimeout(() => {
      setAppliedSearch(trimmed);
      setPageIndex(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  useEffect(() => {
    void loadProducts(
      selectedCategory,
      pageIndex,
      pageSize,
      filterProductsByDate ? selectedDate : undefined,
      appliedSearch || undefined,
      stockStatus,
      sortBy
    );
  }, [
    selectedCategory,
    pageIndex,
    pageSize,
    filterProductsByDate,
    selectedDate,
    appliedSearch,
    stockStatus,
    sortBy,
    loadProducts,
  ]);

  const handleRefreshAll = () => {
    void loadDashboard(selectedDate, true);
    void loadProducts(
      selectedCategory,
      pageIndex,
      pageSize,
      filterProductsByDate ? selectedDate : undefined,
      appliedSearch || undefined,
      stockStatus,
      sortBy
    );
  };

  const handleChangePageSize = (nextSize: number) => {
    setPageSize(nextSize);
    setPageIndex(1);
  };

  const handleSelectCategory = (seg: SellerSegmentFilter) => {
    setSelectedCategory(seg);
    setPageIndex(1);
  };

  const handleChangeSearch = (nextQuery: string, immediate = false) => {
    setSearchInput(nextQuery);
    if (immediate) {
      const trimmed = nextQuery.trim();
      setAppliedSearch(trimmed);
      setPageIndex(1);
    }
  };

  const handleClearAllFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setFilterProductsByDate(false);
    setStockStatus('all');
    setSortBy('newest');
    setPageIndex(1);
  };

  const handleChangeDate = (nextIso: string) => {
    setSelectedDate(nextIso);
    if (filterProductsByDate) {
      setPageIndex(1);
    }
  };

  const handleToggleProductDateFilter = (val: boolean) => {
    setFilterProductsByDate(val);
    setPageIndex(1);
  };

  const handleToggleProductStatus = async (item: SellerProductSummary) => {
    const currentlyActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
    const nextStatus: 'Yes' | 'No' = currentlyActive ? 'No' : 'Yes';
    setBusyProductId(item.categoryId);
    try {
      await sellerApi.toggleProductStatus(item.categoryId, nextStatus);
      if (nextStatus === 'No') {
        setProducts((curr) => curr.filter((it) => it.categoryId !== item.categoryId));
        setTotalProducts((prev) => Math.max(0, prev - 1));
      } else {
        setProducts((curr) =>
          curr.map((it) =>
            it.categoryId === item.categoryId ? { ...it, isActive: nextStatus } : it
          )
        );
      }
      toast.success(
        `${item.categoryId} marked ${nextStatus === 'Yes' ? 'Active' : 'Deactive'}`
      );
      handleRefreshAll();
    } catch (err) {
      showAlert('Status Update Failed', (err as Error).message);
    } finally {
      setBusyProductId(null);
    }
  };

  const categoryTabs = useMemo<CategoryTabDef[]>(() => {
    const ap = dashData?.activeProducts;
    return [
      {
        id: 'all',
        label: 'All Categories',
        heading: 'All Categories Active Product',
        count: ap?.total ?? 0,
      },
      {
        id: 'womens',
        label: 'Womens',
        heading: 'Womens Active Product',
        count: ap?.womens ?? 0,
      },
      {
        id: 'mens',
        label: 'Mens',
        heading: 'Mens Active Product',
        count: ap?.mens ?? 0,
      },
      {
        id: 'girls',
        label: 'Kids - Female',
        heading: 'Kids - Female Active Product',
        count: ap?.femaleKids ?? 0,
      },
      {
        id: 'boys',
        label: 'Kids - Male',
        heading: 'Kids - Male Active Product',
        count: ap?.maleKids ?? 0,
      },
      {
        id: 'electronics',
        label: 'Electronics',
        heading: 'Electronics Active Product',
        count: ap?.electronics ?? 0,
      },
    ];
  }, [dashData]);

  const kpiCardWidth = isWide ? '23.2%' : '48%';
  const statCardWidth = isWide ? '31.8%' : isTablet ? '48%' : '100%';

  return (
    <SellerPortalShell
      activeRoute="dashboard"
      notificationCount={dashData?.kpis.notPackedOrders ?? 0}
      onNavigateRoute={onNavigateRoute}
    >
      {dashLoading && !dashData ? (
        <SkeletonGroup label="Loading seller dashboard..." style={{ padding: SPACING.md, gap: 12 }}>
          <Skeleton height={86} radius={RADIUS.lg} />
          <View style={styles.kpiGrid}>
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} width={kpiCardWidth} height={82} radius={RADIUS.md} />
            ))}
          </View>
          <Skeleton height={220} radius={RADIUS.lg} />
        </SkeletonGroup>
      ) : dashError && !dashData ? (
        <ErrorView
          message={dashError}
          onRetry={() => void loadDashboard(selectedDate, false)}
        />
      ) : (
        <ScrollView
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefreshAll} />
          }
          contentContainerStyle={styles.scrollContent}
        >
          {/* Product Overview & Date Filter Card */}
          <View style={styles.overviewCard}>
            <View style={styles.overviewLeftBlock}>
              <View style={styles.overviewTitleRow}>
                <Text style={styles.overviewTitle}>Product Over View</Text>
                <TouchableOpacity
                  onPress={handleRefreshAll}
                  disabled={refreshing || dashLoading}
                  style={[styles.dashRefreshBtn, (refreshing || dashLoading) && styles.dashRefreshBusy]}
                  activeOpacity={0.85}
                >
                  <Ionicons name="refresh-outline" size={15} color="#0F172A" />
                  <Text style={styles.dashRefreshTxt}>
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.breadcrumb}>
                Home &gt; <Text style={styles.breadcrumbActive}>DashBoard</Text>
              </Text>
            </View>

            <SellerDateFilterControl
              selectedDate={selectedDate}
              filterProductsByDate={filterProductsByDate}
              onChangeDate={handleChangeDate}
              onToggleFilterProducts={handleToggleProductDateFilter}
              onResetToday={() => {
                setSelectedDate(new Date().toISOString().slice(0, 10));
                if (filterProductsByDate) setPageIndex(1);
              }}
            />
          </View>

          {/* 5 Vivid KPI Gradient Cards matching screenshot */}
          <View style={styles.kpiGrid}>
            <LinearGradient
              colors={['#00C853', '#16A34A']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.kpiCard, { width: kpiCardWidth }]}
            >
              <Ionicons name="trending-up-outline" size={26} color="#DC2626" />
              <View style={styles.kpiTextCol}>
                <Text style={styles.kpiLabel}>Total Sales</Text>
                <Text style={styles.kpiValue}>
                  {formatInr(dashData?.kpis.totalSales ?? 0)}
                </Text>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={['#A855F7', '#7E22CE']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.kpiCard, { width: kpiCardWidth }]}
            >
              <Ionicons name="clipboard-outline" size={26} color="#1E293B" />
              <View style={styles.kpiTextCol}>
                <Text style={styles.kpiLabel}>Total Orders</Text>
                <Text style={styles.kpiValue}>{dashData?.kpis.totalOrders ?? 0}</Text>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={['#2563EB', '#1D4ED8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.kpiCard, { width: kpiCardWidth }]}
            >
              <Ionicons name="bar-chart-outline" size={26} color="#0F172A" />
              <View style={styles.kpiTextCol}>
                <Text style={styles.kpiLabel}>Daily Sales</Text>
                <Text style={styles.kpiValue}>
                  {formatInr(dashData?.kpis.dailySales ?? 0)}
                </Text>
                <Text style={styles.kpiSubNote}>Date: {selectedDate}</Text>
              </View>
            </LinearGradient>

            <LinearGradient
              colors={['#14B8A6', '#0D9488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.kpiCard, { width: kpiCardWidth }]}
            >
              <Ionicons name="cart-outline" size={26} color="#0F172A" />
              <View style={styles.kpiTextCol}>
                <Text style={styles.kpiLabel}>Daily Orders</Text>
                <Text style={styles.kpiValue}>{dashData?.kpis.dailyOrders ?? 0}</Text>
                <Text style={styles.kpiSubNote}>Date: {selectedDate}</Text>
              </View>
            </LinearGradient>

            <TouchableOpacity
              onPress={() => onNavigateRoute('pending_orders')}
              activeOpacity={0.9}
              style={{ width: kpiCardWidth }}
            >
              <LinearGradient
                colors={['#F59E0B', '#EA580C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.kpiCardFull}
              >
                <Ionicons name="hourglass-outline" size={26} color="#FFFBEB" />
                <View style={styles.kpiTextCol}>
                  <Text style={styles.kpiLabel}>Pending</Text>
                  <Text style={styles.kpiValue}>
                    {dashData?.kpis.notPackedOrders ?? 0}
                  </Text>
                  <Text style={styles.kpiSubNote}>
                    Payment pending: {dashData?.kpis.pendingOrders ?? 0}
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* 3 White Large Summary Cards matching screenshot */}
          <View style={styles.whiteStatsGrid}>
            <View style={[styles.whiteStatCard, { width: statCardWidth }]}>
              <Text style={styles.whiteStatTitle}>Total Active Product</Text>
              <View style={styles.whiteStatMain}>
                <View style={[styles.statIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="cube-outline" size={44} color="#3B82F6" />
                </View>
                <Text style={styles.whiteStatNumber}>
                  {dashData?.activeProducts.total ?? 0}
                </Text>
              </View>
              <View style={styles.miniCategoryRow}>
                {categoryTabs
                  .filter((c) => c.id !== 'all')
                  .map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => handleSelectCategory(c.id)}
                      style={[
                        styles.miniCatBadge,
                        selectedCategory === c.id && styles.miniCatBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniCatText,
                          selectedCategory === c.id && styles.miniCatTextActive,
                        ]}
                      >
                        {c.label}: {c.count}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>
            </View>

            <View style={[styles.whiteStatCard, { width: statCardWidth }]}>
              <Text style={styles.whiteStatTitle}>Refunds</Text>
              <View style={styles.whiteStatMain}>
                <View style={[styles.statIconWrap, { backgroundColor: '#ECFDF5' }]}>
                  <Ionicons name="cash-outline" size={44} color="#10B981" />
                </View>
                <Text style={styles.whiteStatNumber}>
                  {dashData?.kpis.refunds ?? 0}
                </Text>
              </View>
              <Text style={styles.statFootnote}>No refund records in existing DB</Text>
            </View>

            <View style={[styles.whiteStatCard, { width: statCardWidth }]}>
              <Text style={styles.whiteStatTitle}>Returns</Text>
              <View style={styles.whiteStatMain}>
                <View style={[styles.statIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="sync-circle-outline" size={44} color="#1D4ED8" />
                </View>
                <Text style={styles.whiteStatNumber}>
                  {dashData?.kpis.returns ?? 0}
                </Text>
              </View>
              <Text style={styles.statFootnote}>No return records in existing DB</Text>
            </View>
          </View>

          {/* Active Products Table across ALL Categories + Date Filter */}
          <SellerActiveProductsSection
            selectedCategory={selectedCategory}
            categories={categoryTabs}
            items={products}
            totalRecords={totalProducts}
            pageIndex={pageIndex}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            stockStatus={stockStatus}
            sortBy={sortBy}
            loading={productsLoading}
            busyProductId={busyProductId}
            activeDateFilter={filterProductsByDate ? selectedDate : null}
            searchQuery={searchInput}
            activeSearchQuery={appliedSearch || null}
            onSelectCategory={handleSelectCategory}
            onChangePage={setPageIndex}
            onChangePageSize={handleChangePageSize}
            onChangeStockStatus={(st) => {
              setStockStatus(st);
              setPageIndex(1);
            }}
            onChangeSortBy={(so) => {
              setSortBy(so);
              setPageIndex(1);
            }}
            onChangeSearch={handleChangeSearch}
            onClearDateFilter={() => {
              setFilterProductsByDate(false);
              setPageIndex(1);
            }}
            onClearAllFilters={handleClearAllFilters}
            onToggleProductStatus={(item) => void handleToggleProductStatus(item)}
          />
        </ScrollView>
      )}
    </SellerPortalShell>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingHint: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  scrollContent: {
    padding: SPACING.md,
    gap: 14,
    paddingBottom: 36,
  },

  overviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  overviewLeftBlock: {
    flex: 1,
    minWidth: 210,
    gap: 4,
  },
  overviewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  overviewTitle: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  breadcrumb: { fontSize: 13, color: '#64748B', marginTop: 1 },
  breadcrumbActive: { color: '#2563EB', fontWeight: '700' },
  dashRefreshBtn: {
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
  dashRefreshBusy: { opacity: 0.65 },
  dashRefreshTxt: { fontSize: 12, fontWeight: '700', color: '#0F172A' },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 82,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  kpiCardFull: {
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 82,
    width: '100%',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  kpiTextCol: { flex: 1 },
  kpiLabel: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  kpiValue: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: 2 },
  kpiSubNote: { color: 'rgba(255,255,255,0.88)', fontSize: 10.5, fontWeight: '600', marginTop: 2 },

  whiteStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  whiteStatCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: SPACING.lg,
    gap: 12,
  },
  whiteStatTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  whiteStatMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  statIconWrap: {
    width: 74,
    height: 74,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteStatNumber: { fontSize: 34, fontWeight: '900', color: '#111827' },
  miniCategoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniCatBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F1F5F9',
  },
  miniCatBadgeActive: { backgroundColor: '#0F172A' },
  miniCatText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  miniCatTextActive: { color: COLORS.brandYellow },
  statFootnote: { fontSize: 11, color: '#94A3B8', textAlign: 'center', fontStyle: 'italic' },
});
