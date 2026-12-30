import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { ordersApi } from '../../api/endpoints';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { EmptyView, ErrorView } from '../../components/common/StateViews';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { OrderLineItem } from '../../types/api.types';
import {
  FadeIn,
  MOTION,
  OrdersSkeleton,
  PressableScale,
  StatusChip,
  Timeline,
} from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';
import { buildOrderTimeline, isOrderDelivered } from '../../utils/orderTimeline';

function formatOrderDate(raw?: string | null): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

type CustomerOrderStatusFilter = 'all' | 'paid' | 'pending' | 'packed' | 'not_packed';
const ORDERS_PAGE_SIZE = 20;

const ORDER_FILTERS: Array<{ id: CustomerOrderStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'paid', label: 'Confirmed (Paid / COD)' },
  { id: 'pending', label: 'Pending' },
  { id: 'packed', label: 'Packed' },
  { id: 'not_packed', label: 'Not Packed' },
];

export const OrdersScreen: React.FC<{
  onRequireAuth: () => void;
  onPressProduct: (categoryId: string) => void;
}> = ({ onRequireAuth, onPressProduct }) => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderLineItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<CustomerOrderStatusFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [pageIndex, setPageIndex] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch) return;
    const t = setTimeout(() => {
      setAppliedSearch(trimmed);
      setPageIndex(1);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput, appliedSearch]);

  const loadOrders = useCallback(
    async (
      statusVal: CustomerOrderStatusFilter,
      searchStr: string,
      pageNum = 1,
      append = false,
      isRefresh = false
    ) => {
      if (!user || user.role !== 'customer') {
        setOrders([]);
        setTotalRecords(0);
        setLoading(false);
        setError(null);
        return;
      }

      const reqId = ++reqIdRef.current;
      if (append) {
        setLoadingMore(true);
      } else if (isRefresh) {
        setRefreshing(true);
      } else if (!hasLoadedRef.current || pageNum === 1) {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await ordersApi.listPaidOrders(pageNum, ORDERS_PAGE_SIZE, {
          status: statusVal,
          search: searchStr || undefined,
        });
        if (reqId !== reqIdRef.current) return;
        hasLoadedRef.current = true;
        setTotalRecords(Number(res.totalRecords || 0));
        setPageIndex(pageNum);
        const list = Array.isArray(res.items) ? res.items : [];
        setOrders((prev) => (append ? [...prev, ...list] : list));
      } catch (err) {
        if (reqId !== reqIdRef.current) return;
        if (!append && !hasLoadedRef.current) {
          setError((err as Error).message || 'Could not load your orders right now.');
        }
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [user]
  );

  useEffect(() => {
    hasLoadedRef.current = false;
    void loadOrders(statusFilter, appliedSearch, 1, false, false);
  }, [statusFilter, appliedSearch, loadOrders]);

  useFocusEffect(
    useCallback(() => {
      if (user?.role === 'customer' && hasLoadedRef.current) {
        void loadOrders(statusFilter, appliedSearch, 1, false, false);
      }
    }, [user, statusFilter, appliedSearch, loadOrders])
  );

  const handleReorderPress = useCallback((item: OrderLineItem) => {
    showAlert(
      'Reorder',
      `Reorder for "${item.productTitle || item.categoryId || 'Product'}" (Order #${item.orderId}) will connect via the Delivery API once integrated.`
    );
  }, []);

  if (!user || user.role !== 'customer') {
    return (
      <View style={styles.root}>
        <EmptyView
          icon="receipt-outline"
          title="Sign in to view your Philowins orders"
          subtitle="Track payments, verification, packing, and delivery updates in one place."
          actionLabel="Sign in"
          onAction={onRequireAuth}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Orders</Text>
        {totalRecords > 0 ? (
          <Text style={styles.headerCount}>
            Showing {orders.length} of {totalRecords} items
          </Text>
        ) : null}
      </View>

      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {ORDER_FILTERS.map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <PressableScale
                key={opt.id}
                onPress={() => {
                  setStatusFilter(opt.id);
                  setPageIndex(1);
                }}
                haptic="selection"
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipTxt, active && styles.filterChipTxtActive]}>
                  {opt.label}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>

        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={16} color={COLORS.textSecondary} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmitEditing={() => {
              setAppliedSearch(searchInput.trim());
              setPageIndex(1);
            }}
            returnKeyType="search"
            placeholder="Search order ID or product name..."
            placeholderTextColor={COLORS.textSecondary}
            style={styles.searchInput}
          />
          {searchInput ? (
            <TouchableOpacity
              onPress={() => {
                setSearchInput('');
                setAppliedSearch('');
                setPageIndex(1);
              }}
            >
              <Ionicons name="close-circle" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {loading && orders.length === 0 ? (
        <OrdersSkeleton count={4} />
      ) : error && orders.length === 0 ? (
        <ErrorView
          message={error}
          onRetry={() => void loadOrders(statusFilter, appliedSearch, 1, false, false)}
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, idx) => `${item.orderId}_${item.id}_${idx}`}
          refreshing={refreshing}
          onRefresh={() => void loadOrders(statusFilter, appliedSearch, 1, false, true)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyView
              icon="bag-handle-outline"
              title="No matching orders"
              subtitle={
                statusFilter !== 'all' || appliedSearch
                  ? 'Try clearing your status or search filter.'
                  : 'Once you complete checkout, your orders and delivery timeline will appear here.'
              }
            />
          }
          ListFooterComponent={
            orders.length < totalRecords ? (
              <PressableScale
                onPress={() =>
                  void loadOrders(statusFilter, appliedSearch, pageIndex + 1, true, false)
                }
                disabled={loadingMore}
                haptic="light"
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator color={COLORS.navyDark} />
                ) : (
                  <Text style={styles.loadMoreTxt}>Load more orders</Text>
                )}
              </PressableScale>
            ) : undefined
          }
          renderItem={({ item, index }) => {
            const rowKey = `${item.orderId}_${item.id}`;
            const isExpanded = expandedKey === rowKey;
            const { steps, statusLabel, statusTone } = buildOrderTimeline(item);
            const addr = item.deliveryAddress;
            const addrText = addr
              ? [addr.name, addr.houseNo, addr.city, addr.district, addr.state, addr.pincode]
                  .filter(Boolean)
                  .join(', ')
              : '';

            return (
              <FadeIn delay={Math.min(index, 6) * MOTION.stagger} offsetY={8}>
                <PressableScale
                  onPress={() => setExpandedKey(isExpanded ? null : rowKey)}
                  haptic="selection"
                  scaleTo={0.99}
                  style={styles.card}
                >
                  <View style={styles.cardTop}>
                    <View>
                      <Text style={styles.orderId}>Order #{item.orderId}</Text>
                      {item.createdOn ? (
                        <Text style={styles.orderDate}>{formatOrderDate(item.createdOn)}</Text>
                      ) : null}
                    </View>
                    <StatusChip label={statusLabel} tone={statusTone} />
                  </View>

                  <View style={styles.cardBody}>
                    <SmartProductImage
                      uri={item.imageUrl}
                      style={styles.img}
                      resizeMode="contain"
                    />
                    <View style={styles.infoCol}>
                      <Text style={styles.productTitle} numberOfLines={2}>
                        {item.productTitle || 'Philowins Item'}
                      </Text>
                      <Text style={styles.metaText}>
                        Qty {item.quantity}
                        {item.size ? ` · Size ${item.size}` : ''}
                        {item.color ? ` · ${item.color}` : ''}
                      </Text>
                      <Text style={styles.amountText}>
                        {formatInr(item.totalAmount || item.amount)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.expandRow}>
                    <View style={styles.trackHint}>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color={COLORS.navyPill}
                      />
                      <Text style={styles.trackHintText}>
                        {isExpanded ? 'Hide tracking timeline' : 'View tracking timeline'}
                      </Text>
                    </View>

                    <View style={styles.cardActionsRow}>
                      {!isOrderDelivered(item) ? (
                        <PressableScale
                          onPress={() => handleReorderPress(item)}
                          haptic="light"
                          style={styles.reorderBtn}
                          accessibilityLabel={`Reorder ${item.productTitle || 'product'}`}
                        >
                          <Ionicons name="repeat-outline" size={15} color={COLORS.navyDark} />
                          <Text style={styles.reorderBtnText}>Reorder</Text>
                        </PressableScale>
                      ) : null}

                      {item.categoryId ? (
                        <PressableScale
                          onPress={() => onPressProduct(item.categoryId)}
                          haptic="light"
                          style={styles.viewProductBtn}
                        >
                          <Text style={styles.viewProductText}>View product</Text>
                        </PressableScale>
                      ) : null}
                    </View>
                  </View>

                  {isExpanded ? (
                    <View style={styles.timelineWrap}>
                      <Timeline steps={steps} />
                      {addrText ? (
                        <View style={styles.addressBox}>
                          <Text style={styles.addressLabel}>Delivery Address</Text>
                          <Text style={styles.addressValue}>{addrText}</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </PressableScale>
              </FadeIn>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.charcoalDark,
    paddingHorizontal: SPACING.lg,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  headerCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.brandYellow,
  },
  filterWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 8,
    gap: 8,
  },
  filterRow: {
    paddingHorizontal: SPACING.md,
    gap: 6,
  },
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  filterChipTxt: { fontSize: 11.5, fontWeight: '700', color: COLORS.textPrimary },
  filterChipTxtActive: { color: COLORS.textInverse },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.textPrimary },
  loadMoreBtn: {
    marginTop: 6,
    minHeight: 44,
    backgroundColor: COLORS.amberAccent,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreTxt: { fontWeight: '800', color: COLORS.navyDark },
  list: { padding: SPACING.md, gap: 12, paddingBottom: 28 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  orderId: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  orderDate: {
    marginTop: 2,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  cardBody: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  img: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  infoCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  productTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  expandRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  trackHint: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trackHintText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.navyPill,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  reorderBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.amberAccent,
    borderWidth: 1,
    borderColor: '#D97706',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  reorderBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.navyDark,
  },
  viewProductBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewProductText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  timelineWrap: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  addressBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addressLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  addressValue: {
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
});
