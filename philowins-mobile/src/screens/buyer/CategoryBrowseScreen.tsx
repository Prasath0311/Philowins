import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { productsApi } from '../../api/endpoints';
import { MobileHeader } from '../../components/common/MobileHeader';
import { PriceBlock } from '../../components/common/PriceBlock';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { EmptyView, ErrorView } from '../../components/common/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, ProductCardItem } from '../../types/api.types';
import { FadeIn, MOTION, PressableScale } from '../../ui';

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
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'discount_desc'>('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(20);
  const [items, setItems] = useState<ProductCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageRequestIdRef = useRef(0);
  const lookupRequestIdRef = useRef(0);

  useEffect(() => {
    setSegment(initialSegment);
    setSelectedSub(undefined);
  }, [initialSegment]);

  const loadLookups = useCallback(async (seg: CatalogSegment) => {
    const reqId = ++lookupRequestIdRef.current;
    try {
      const res = await productsApi.getLookups(`active-categories-${seg}`);
      if (reqId !== lookupRequestIdRef.current) return;
      setSubCategories(res.items || []);
    } catch {
      if (reqId !== lookupRequestIdRef.current) return;
      setSubCategories([]);
    }
  }, []);

  const loadPage = useCallback(
    async (
      seg: CatalogSegment,
      pageNum: number,
      catName: string | undefined,
      sortVal: 'newest' | 'price_asc' | 'price_desc' | 'discount_desc',
      stockFlag: boolean,
      limit: number,
      append = false
    ) => {
      const reqId = ++pageRequestIdRef.current;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await productsApi.listSegment(seg, {
          categoryName: catName,
          sortBy: sortVal,
          inStockOnly: stockFlag || undefined,
          page: pageNum,
          pageSize: limit,
        });
        if (reqId !== pageRequestIdRef.current) return;
        setTotalRecords(res.totalRecords || 0);
        setPage(pageNum);
        setItems((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
      } catch (err) {
        if (reqId !== pageRequestIdRef.current) return;
        if (!append) {
          setError((err as Error).message || 'Could not load products for this category.');
        }
      } finally {
        if (reqId === pageRequestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void loadLookups(segment);
  }, [segment, loadLookups]);

  useEffect(() => {
    void loadPage(segment, 1, selectedSub, sortBy, inStockOnly, pageSize, false);
  }, [segment, selectedSub, sortBy, inStockOnly, pageSize, loadPage]);

  return (
    <View style={styles.root}>
      <MobileHeader
        cartCount={itemCount}
        userLabel={user?.userName || user?.mobile}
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

      {subCategories.length > 0 ? (
        <View style={styles.subBarWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subBar}
          >
            <PressableScale
              onPress={() => setSelectedSub(undefined)}
              haptic="selection"
              style={[styles.subPill, !selectedSub && styles.subPillActive]}
            >
              <Text style={[styles.subPillText, !selectedSub && styles.subPillTextActive]}>
                All
              </Text>
            </PressableScale>
            {subCategories.map((sc, idx) => {
              const active = selectedSub === sc.label;
              return (
                <PressableScale
                  key={`${segment}_${sc.label}_${idx}`}
                  onPress={() => setSelectedSub(active ? undefined : sc.label)}
                  haptic="selection"
                  style={[styles.subPill, active && styles.subPillActive]}
                >
                  <Text style={[styles.subPillText, active && styles.subPillTextActive]}>
                    {sc.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.paramStripWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.paramStrip}
        >
          <PressableScale
            onPress={() => setInStockOnly((v) => !v)}
            haptic="selection"
            style={[styles.paramChip, inStockOnly && styles.paramChipStock]}
          >
            <Text style={[styles.paramChipText, inStockOnly && styles.paramChipTextActive]}>
              In Stock
            </Text>
          </PressableScale>
          {(
            [
              ['newest', 'Newest'],
              ['price_asc', 'Price ↑'],
              ['price_desc', 'Price ↓'],
              ['discount_desc', 'Discount'],
            ] as const
          ).map(([id, label]) => (
            <PressableScale
              key={id}
              onPress={() => setSortBy(id)}
              haptic="selection"
              style={[styles.paramChip, sortBy === id && styles.paramChipActive]}
            >
              <Text style={[styles.paramChipText, sortBy === id && styles.paramChipTextActive]}>
                {label}
              </Text>
            </PressableScale>
          ))}
          {([10, 20, 50, 100] as const).map((sz) => (
            <PressableScale
              key={sz}
              onPress={() => setPageSize(sz)}
              haptic="selection"
              style={[styles.paramChip, pageSize === sz && styles.paramChipSize]}
            >
              <Text style={[styles.paramChipText, pageSize === sz && styles.paramChipSizeText]}>
                {sz}/pg
              </Text>
            </PressableScale>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ProductGridSkeleton count={6} label="Loading products..." />
      ) : error ? (
        <ErrorView
          message={error}
          onRetry={() => void loadPage(segment, 1, selectedSub, sortBy, inStockOnly, pageSize, false)}
        />
      ) : (
        <FlatList
          key={gridColumns}
          data={items}
          keyExtractor={(item, idx) => `${segment}_${item.categoryId}_${idx}`}
          numColumns={gridColumns}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridList}
          ListHeaderComponent={
            <Text style={styles.countText}>
              Showing {items.length} of {totalRecords} products
            </Text>
          }
          ListEmptyComponent={
            <EmptyView
              icon="pricetags-outline"
              title="No products in this category"
              subtitle={
                selectedSub
                  ? `No active items found under "${selectedSub}".`
                  : 'Try another category from the menu above.'
              }
              actionLabel={selectedSub ? 'Show all in category' : undefined}
              onAction={selectedSub ? () => setSelectedSub(undefined) : undefined}
            />
          }
          renderItem={({ item, index }) => (
            <View style={{ width: cardWidth }}>
              <FadeIn delay={Math.min(index, 7) * MOTION.stagger} offsetY={8}>
                <PressableScale
                  onPress={() => onPressProduct(item.categoryId)}
                  haptic="light"
                  style={styles.card}
                >
                  {item.dealLabel ? (
                    <View style={styles.dealPill}>
                      <Text style={styles.dealText}>{item.dealLabel}</Text>
                    </View>
                  ) : null}
                  <SmartProductImage
                    uri={item.imageUrl}
                    style={styles.image}
                    resizeMode="contain"
                  />
                  <Text style={styles.brand} numberOfLines={1}>
                    {item.brandName || 'Philowins'}
                  </Text>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.productName}
                  </Text>
                  <PriceBlock
                    finalPrice={item.finalPrice}
                    mrpPrice={item.price}
                    discount={item.discount}
                    compact
                  />
                </PressableScale>
              </FadeIn>
            </View>
          )}
          ListFooterComponent={
            items.length < totalRecords ? (
              <PressableScale
                onPress={() =>
                  void loadPage(segment, page + 1, selectedSub, sortBy, inStockOnly, pageSize, true)
                }
                disabled={loadingMore}
                haptic="light"
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator color={COLORS.navyDark} />
                ) : (
                  <Text style={styles.loadMoreText}>Load more products</Text>
                )}
              </PressableScale>
            ) : undefined
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  subBarWrap: {
    backgroundColor: COLORS.surfaceMuted,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  subBar: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  subPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subPillActive: { backgroundColor: COLORS.navyDark, borderColor: COLORS.navyDark },
  subPillText: { fontSize: 12, color: COLORS.textPrimary, fontWeight: '600' },
  subPillTextActive: { color: COLORS.textInverse },
  paramStripWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  paramStrip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    gap: 6,
    alignItems: 'center',
  },
  paramChip: {
    minHeight: 30,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  paramChipActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  paramChipStock: { backgroundColor: '#15803D', borderColor: '#15803D' },
  paramChipSize: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' },
  paramChipText: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary },
  paramChipTextActive: { color: COLORS.textInverse },
  paramChipSizeText: { color: '#1D4ED8' },
  countText: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
  gridList: { padding: SPACING.md, paddingBottom: 28 },
  gridRow: { justifyContent: 'flex-start', gap: 10, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dealPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.dealRedBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  dealText: { fontSize: 10, fontWeight: '800', color: COLORS.textInverse },
  image: { width: '100%', height: 138, backgroundColor: COLORS.surfaceMuted, borderRadius: 6 },
  brand: { fontSize: 11, fontWeight: '700', color: COLORS.navyPill, marginTop: 6 },
  title: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, marginVertical: 3, minHeight: 34 },
  loadMoreBtn: {
    marginTop: 12,
    minHeight: 44,
    backgroundColor: COLORS.amberAccent,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: { fontWeight: '800', color: COLORS.navyDark },
});
