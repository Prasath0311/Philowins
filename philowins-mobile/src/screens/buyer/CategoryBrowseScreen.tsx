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
import { productsApi } from '../../api/endpoints';
import { MobileHeader } from '../../components/common/MobileHeader';
import { PriceBlock } from '../../components/common/PriceBlock';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, ProductCardItem } from '../../types/api.types';

interface CategoryBrowseScreenProps {
  initialSegment?: CatalogSegment;
  onPressProduct: (categoryId: string) => void;
  onSearchSubmit: (q: string) => void;
  onPressCart: () => void;
  onPressAccount: () => void;
  onPressLogo?: () => void;
}

export const CategoryBrowseScreen: React.FC<CategoryBrowseScreenProps> = ({
  initialSegment = 'womens',
  onPressProduct,
  onSearchSubmit,
  onPressCart,
  onPressAccount,
  onPressLogo,
}) => {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { gridColumns, isTablet, isLargeTablet } = useResponsiveLayout();
  const cardWidth = isLargeTablet ? '23.8%' : isTablet ? '32%' : '48.4%';
  const [segment, setSegment] = useState<CatalogSegment>(initialSegment);
  const [subCategories, setSubCategories] = useState<Array<{ label: string; count?: number }>>([]);
  const [selectedSub, setSelectedSub] = useState<string | undefined>(undefined);
  const [items, setItems] = useState<ProductCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setSegment(initialSegment);
    setSelectedSub(undefined);
  }, [initialSegment]);

  const loadLookups = useCallback(async (seg: CatalogSegment) => {
    try {
      const res = await productsApi.getLookups(`active-categories-${seg}`);
      setSubCategories(res.items || []);
    } catch {
      setSubCategories([]);
    }
  }, []);

  const loadPage = useCallback(
    async (seg: CatalogSegment, pageNum: number, catName?: string, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const res = await productsApi.listSegment(seg, {
          categoryName: catName,
          page: pageNum,
          pageSize: 16,
        });
        setTotalRecords(res.totalRecords || 0);
        setPage(pageNum);
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadLookups(segment);
    void loadPage(segment, 1, selectedSub, false);
  }, [segment, selectedSub, loadLookups, loadPage]);

  return (
    <View style={styles.root}>
      <MobileHeader
        cartCount={itemCount}
        userLabel={user ? user.userName || user.mobile.slice(-4) : 'Login'}
        activeSegment={segment}
        onSearchSubmit={onSearchSubmit}
        onPressCart={onPressCart}
        onPressAccount={onPressAccount}
        onPressLogo={onPressLogo}
        onSelectCategory={(next) => {
          setSelectedSub(undefined);
          setSegment(next);
        }}
      />

      {subCategories.length > 0 && (
        <View style={styles.subStrip}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subScroll}>
            <TouchableOpacity
              onPress={() => setSelectedSub(undefined)}
              style={[styles.subPill, !selectedSub && styles.subPillActive]}
            >
              <Text style={[styles.subPillText, !selectedSub && styles.subPillTextActive]}>All</Text>
            </TouchableOpacity>
            {subCategories.map((sc, idx) => {
              const active = selectedSub === sc.label;
              return (
                <TouchableOpacity
                  key={`${segment}_${sc.label}_${idx}`}
                  onPress={() => setSelectedSub(active ? undefined : sc.label)}
                  style={[styles.subPill, active && styles.subPillActive]}
                >
                  <Text style={[styles.subPillText, active && styles.subPillTextActive]}>
                    {sc.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.navyDark} />
        </View>
      ) : (
        <FlatList
          key={`browse-${gridColumns}`}
          data={items}
          keyExtractor={(item) => item.categoryId}
          numColumns={gridColumns}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridList}
          ListHeaderComponent={
            <Text style={styles.countText}>
              Showing {items.length} of {totalRecords} products
            </Text>
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No active products found in this category.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => onPressProduct(item.categoryId)}
              style={[styles.card, { width: cardWidth }]}
              activeOpacity={0.86}
            >
              <View style={styles.dealPill}>
                <Text style={styles.dealText}>{item.dealLabel}</Text>
              </View>
              <SmartProductImage uri={item.imageUrl} style={styles.image} resizeMode="contain" />
              <Text style={styles.title} numberOfLines={2}>
                {item.productName}
              </Text>
              <PriceBlock finalPrice={item.finalPrice} mrpPrice={item.price} discount={item.discount} compact />
            </TouchableOpacity>
          )}
          ListFooterComponent={
            items.length < totalRecords ? (
              <TouchableOpacity
                onPress={() => void loadPage(segment, page + 1, selectedSub, true)}
                disabled={loadingMore}
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator color={COLORS.navyDark} />
                ) : (
                  <Text style={styles.loadMoreText}>Load more products</Text>
                )}
              </TouchableOpacity>
            ) : undefined
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  subStrip: { backgroundColor: COLORS.surfaceMuted, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  subScroll: { paddingHorizontal: SPACING.md, paddingVertical: 8, gap: 8 },
  subPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subPillActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  subPillText: { fontSize: 12, color: COLORS.textPrimary, fontWeight: '600' },
  subPillTextActive: { color: COLORS.textInverse },
  countText: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  gridList: { padding: SPACING.md, paddingBottom: 24 },
  gridRow: { justifyContent: 'flex-start', gap: 10, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'space-between',
  },
  dealPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.dealRedBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dealText: { color: COLORS.textInverse, fontSize: 10, fontWeight: '800' },
  image: { width: '100%', height: 132, marginVertical: 6 },
  title: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, minHeight: 36, marginBottom: 4 },
  emptyText: { fontSize: 14, color: COLORS.textSecondary },
  loadMoreBtn: {
    marginTop: 12,
    backgroundColor: COLORS.amberAccent,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
  },
  loadMoreText: { fontWeight: '800', color: COLORS.navyDark },
});
