import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ordersApi } from '../../api/endpoints';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { OrderLineItem } from '../../types/api.types';
import { formatInr } from '../../utils/currency';

export const OrdersScreen: React.FC<{
  onRequireAuth: () => void;
  onPressProduct: (categoryId: string) => void;
}> = ({ onRequireAuth, onPressProduct }) => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (!user || user.role !== 'customer') return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await ordersApi.listAllOrders();
      setOrders(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOrders(false);
  }, [loadOrders]);

  if (!user || user.role !== 'customer') {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Sign in to view your Philowins orders</Text>
        <TouchableOpacity onPress={onRequireAuth} style={styles.cta}>
          <Text style={styles.ctaText}>Customer Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navyDark} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, idx) => `${item.orderId}_${item.id}_${idx}`}
          refreshing={refreshing}
          onRefresh={() => void loadOrders(true)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No orders placed yet.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => item.categoryId && onPressProduct(item.categoryId)}
              style={styles.card}
              activeOpacity={0.86}
            >
              {item.imageUrl && (
                <SmartProductImage uri={item.imageUrl} style={styles.img} resizeMode="contain" />
              )}
              <View style={styles.body}>
                <Text style={styles.orderId}>Order #{item.orderId}</Text>
                <Text style={styles.title} numberOfLines={2}>
                  {item.productTitle}
                </Text>
                <Text style={styles.meta}>
                  Qty: {item.quantity} · Size: {item.size} · {item.paymentMode}
                </Text>
                <View style={styles.bottomRow}>
                  <Text style={styles.amount}>{formatInr(item.amount || item.totalAmount)}</Text>
                  <Text style={styles.status}>{item.packingStatus || 'Confirmed'}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  cta: { backgroundColor: COLORS.amberCta, paddingHorizontal: 22, paddingVertical: 11, borderRadius: RADIUS.pill },
  ctaText: { fontWeight: '800', color: COLORS.navyDark },
  list: { padding: SPACING.md, gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  img: { width: 72, height: 84, backgroundColor: COLORS.surfaceMuted, borderRadius: 6 },
  body: { flex: 1 },
  orderId: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  amount: { fontSize: 15, fontWeight: '900', color: COLORS.textPrimary },
  status: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.successGreen,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
});
