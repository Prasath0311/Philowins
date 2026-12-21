import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sellerApi } from '../../api/endpoints';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { OrderLineItem } from '../../types/api.types';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

type OrderFilter = 'all_paid' | 'confirmed' | 'pending' | 'not_packed';

export const SellerOrdersScreen: React.FC = () => {
  const [filter, setFilter] = useState<OrderFilter>('all_paid');
  const [orders, setOrders] = useState<OrderLineItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async (f: OrderFilter) => {
    setLoading(true);
    try {
      const res = await sellerApi.listOrders(f, 1, 25);
      setOrders(res.items || []);
    } catch (err) {
      showAlert('Orders Error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders(filter);
  }, [filter, loadOrders]);

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Incoming Seller Orders</Text>
      </View>

      <View style={styles.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(
            [
              ['all_paid', 'Paid + Address'],
              ['confirmed', 'Confirmed'],
              ['pending', 'Pending'],
              ['not_packed', 'Not Packed'],
            ] as const
          ).map(([id, label]) => (
            <TouchableOpacity
              key={id}
              onPress={() => setFilter(id)}
              style={[styles.chip, filter === id && styles.chipActive]}
            >
              <Text style={[styles.chipText, filter === id && styles.chipTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navyDark} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, idx) => `${item.orderId}_${item.id}_${idx}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.muted}>No orders in this filter.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.top}>
                <Text style={styles.orderId}>#{item.orderId}</Text>
                <Text style={styles.status}>{item.paymentStatus}</Text>
              </View>
              <Text style={styles.title}>{item.productTitle}</Text>
              <Text style={styles.meta}>
                Qty: {item.quantity} · Size: {item.size} · {formatInr(item.amount || item.totalAmount)}
              </Text>
              {item.deliveryAddress.city ? (
                <Text style={styles.addr}>
                  Ship to: {item.deliveryAddress.name}, {item.deliveryAddress.city} ({item.deliveryAddress.pincode})
                </Text>
              ) : null}
            </View>
          )}
          ListFooterComponent={
            <Text style={styles.dbNote}>
              Note: Marking PackingStatus/OrderVerification requires DB SP approval (__________02PhilowinsCart).
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.navyDark, padding: SPACING.md },
  headerTitle: { color: COLORS.textInverse, fontSize: 17, fontWeight: '800' },
  filterRow: { backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  filterScroll: { padding: SPACING.sm, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  chipTextActive: { color: COLORS.textInverse },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  list: { padding: SPACING.md, gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  orderId: { fontSize: 12, fontWeight: '800', color: '#007185' },
  status: { fontSize: 11, fontWeight: '800', color: COLORS.successGreen },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  meta: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 4 },
  addr: { fontSize: 12, color: COLORS.navySub, marginTop: 4 },
  muted: { fontSize: 13.5, color: COLORS.textSecondary },
  dbNote: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12 },
});
