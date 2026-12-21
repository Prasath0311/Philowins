import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { productsApi } from '../../api/endpoints';
import { MobileHeader } from '../../components/common/MobileHeader';
import { PriceBlock } from '../../components/common/PriceBlock';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { ProductCardItem } from '../../types/api.types';

export const SearchScreen: React.FC<{
  initialQuery: string;
  onPressProduct: (categoryId: string) => void;
  onPressCart: () => void;
  onPressAccount: () => void;
  onPressLogo?: () => void;
}> = ({ initialQuery, onPressProduct, onPressCart, onPressAccount, onPressLogo }) => {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { gridColumns, isTablet, isLargeTablet } = useResponsiveLayout();
  const cardWidth = isLargeTablet ? '23.8%' : isTablet ? '32%' : '48.4%';
  const [query, setQuery] = useState(initialQuery);
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'apparel' | 'electronics'>('all');
  const [items, setItems] = useState<ProductCardItem[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = useCallback(async (q: string, seg: 'all' | 'apparel' | 'electronics') => {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const res = await productsApi.search(q.trim(), seg);
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      void runSearch(initialQuery, segmentFilter);
    }
  }, [initialQuery, segmentFilter, runSearch]);

  return (
    <View style={styles.root}>
      <MobileHeader
        cartCount={itemCount}
        userLabel={user ? user.userName || user.mobile.slice(-4) : 'Login'}
        initialQuery={query}
        onSearchSubmit={(q) => {
          setQuery(q);
          void runSearch(q, segmentFilter);
        }}
        onPressCart={onPressCart}
        onPressAccount={onPressAccount}
        onPressLogo={onPressLogo}
      />

      <View style={styles.filterBar}>
        {(['all', 'apparel', 'electronics'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setSegmentFilter(f)}
            style={[styles.filterChip, segmentFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, segmentFilter === f && styles.filterTextActive]}>
              {f === 'all' ? 'All Products' : f === 'apparel' ? 'Apparel' : 'Electronics'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.charcoalDark} />
        </View>
      ) : (
        <FlatList
          key={`search-${gridColumns}`}
          data={items}
          keyExtractor={(item) => `${item.segment}_${item.categoryId}`}
          numColumns={gridColumns}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Text style={styles.resultsHeader}>
              {items.length} results for "{query}"
            </Text>
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.empty}>No products matched "{query}".</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => onPressProduct(item.categoryId)}
              style={[styles.card, { width: cardWidth }]}
              activeOpacity={0.86}
            >
              <SmartProductImage uri={item.imageUrl} style={styles.img} resizeMode="contain" />
              <Text style={styles.title} numberOfLines={2}>
                {item.productName}
              </Text>
              <PriceBlock finalPrice={item.finalPrice} mrpPrice={item.price} discount={item.discount} compact />
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  filterTextActive: { color: COLORS.textInverse },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  list: { padding: SPACING.md },
  row: { justifyContent: 'flex-start', gap: 10, marginBottom: 10 },
  resultsHeader: { fontSize: 12.5, color: COLORS.textSecondary, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  img: { width: '100%', height: 130, marginBottom: 6 },
  title: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, minHeight: 36, marginBottom: 4 },
  empty: { fontSize: 14, color: COLORS.textSecondary },
});
