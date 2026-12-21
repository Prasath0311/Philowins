import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sellerApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { SellerDashboardResponse } from '../../types/api.types';
import { formatInr } from '../../utils/currency';

export const SellerDashboardScreen: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<SellerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await sellerApi.getDashboard();
      setData(res);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.brand}>Philowins Seller Hub</Text>
        <Text style={styles.sub}>{user?.userName || user?.email}</Text>
      </View>

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navyDark} />
        </View>
      ) : data ? (
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadDashboard(true)} />}
          contentContainerStyle={styles.container}
        >
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Total Sales</Text>
              <Text style={styles.kpiValue}>{formatInr(data.kpis.totalSales)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Total Orders</Text>
              <Text style={styles.kpiValue}>{data.kpis.totalOrders}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Today's Sales</Text>
              <Text style={styles.kpiValue}>{formatInr(data.kpis.dailySales)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Not Packed</Text>
              <Text style={[styles.kpiValue, { color: COLORS.dealRed }]}>
                {data.kpis.notPackedOrders}
              </Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Active Listings ({data.activeProducts.total})</Text>
            {[
              ['Women', data.activeProducts.womens],
              ['Men', data.activeProducts.mens],
              ['Girls', data.activeProducts.femaleKids],
              ['Boys', data.activeProducts.maleKids],
              ['Electronics', data.activeProducts.electronics],
            ].map(([label, count]) => (
              <View key={String(label)} style={styles.row}>
                <Text style={styles.rowLabel}>{label}</Text>
                <Text style={styles.rowVal}>{count}</Text>
              </View>
            ))}
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Order Status Breakdown</Text>
            {data.orderStatusChart.length === 0 ? (
              <Text style={styles.muted}>No order status history yet.</Text>
            ) : (
              data.orderStatusChart.map((c) => (
                <View key={c.status} style={styles.row}>
                  <Text style={styles.rowLabel}>{c.status}</Text>
                  <Text style={styles.rowVal}>{c.count}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.navyDark, padding: SPACING.lg },
  brand: { color: COLORS.amberAccent, fontSize: 18, fontWeight: '900' },
  sub: { color: COLORS.textInverse, fontSize: 12.5, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: SPACING.md, gap: 12, paddingBottom: 28 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  kpiCard: {
    width: '48.2%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  kpiValue: { fontSize: 20, fontWeight: '900', color: COLORS.textPrimary, marginTop: 4 },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rowLabel: { fontSize: 13.5, color: COLORS.textPrimary, fontWeight: '600' },
  rowVal: { fontSize: 14, fontWeight: '800', color: COLORS.navyDark },
  muted: { fontSize: 13, color: COLORS.textSecondary },
});
