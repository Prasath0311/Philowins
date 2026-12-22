import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { productsApi } from '../../api/endpoints';
import {
  AmazonFilterModal,
  AmazonPickerSheet,
  type FilterSectionConfig,
} from '../../components/common/AmazonFilterModal';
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortPickerOpen, setSortPickerOpen] = useState(false);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);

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

  const sortOptions = useMemo(
    () => [
      { id: 'newest', label: 'Featured / Newest' },
      { id: 'price_asc', label: 'Price: Low to High' },
      { id: 'price_desc', label: 'Price: High to Low' },
      { id: 'discount_desc', label: 'Highest Discount' },
    ],
    []
  );

  const pageSizeChoices = useMemo(
    () => [10, 20, 50, 100].map((sz) => ({ id: String(sz), label: `${sz} per page` })),
    []
  );

  const filterSections = useMemo<FilterSectionConfig[]>(() => {
    const secs: FilterSectionConfig[] = [];
    if (subCategories.length > 0) {
      secs.push({
        key: 'subCategory',
        title: 'Sub-Category',
        value: selectedSub || '__all__',
        options: [
          { id: '__all__', label: 'All Types' },
          ...subCategories.map((sc) => ({ id: sc.label, label: sc.label })),
        ],
      });
    }
    secs.push(
      {
        key: 'availability',
        title: 'Availability',
        value: inStockOnly ? 'in_stock' : 'all',
        options: [
          { id: 'all', label: 'Include Out of Stock' },
          { id: 'in_stock', label: 'In Stock Only' },
        ],
      },
      {
        key: 'sortBy',
        title: 'Sort By',
        value: sortBy,
        options: sortOptions,
      }
    );
    return secs;
  }, [subCategories, selectedSub, inStockOnly, sortBy, sortOptions]);

  const activeFilterCount =
    (selectedSub ? 1 : 0) + (inStockOnly ? 1 : 0) + (sortBy !== 'newest' ? 1 : 0);

  const activeSortShort =
    sortBy === 'price_asc'
      ? 'Price: Low'
      : sortBy === 'price_desc'
        ? 'Price: High'
        : sortBy === 'discount_desc'
          ? 'Discount'
          : 'Sort';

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

      <View style={styles.amazonBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.amazonBar}
        >
          <TouchableOpacity
            onPress={() => setFilterOpen(true)}
            style={[styles.amazonFilterBtn, activeFilterCount > 0 && styles.amazonFilterBtnActive]}
            activeOpacity={0.85}
          >
            <Ionicons
              name="options-outline"
              size={15}
              color={activeFilterCount > 0 ? '#0F766E' : COLORS.textPrimary}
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
              <View style={styles.filterCountPill}>
                <Text style={styles.filterCountTxt}>{activeFilterCount}</Text>
              </View>
            ) : (
              <Ionicons name="chevron-down" size={13} color={COLORS.textSecondary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSortPickerOpen(true)}
            style={[styles.amazonPill, sortBy !== 'newest' && styles.amazonPillSelected]}
            activeOpacity={0.85}
          >
            <Text
              style={[styles.amazonPillTxt, sortBy !== 'newest' && styles.amazonPillTxtSelected]}
            >
              {activeSortShort}
            </Text>
            <Ionicons
              name="chevron-down"
              size={13}
              color={sortBy !== 'newest' ? '#0F766E' : COLORS.textSecondary}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setInStockOnly((v) => !v)}
            style={[styles.amazonPill, inStockOnly && styles.amazonPillStock]}
            activeOpacity={0.85}
          >
            <Ionicons
              name={inStockOnly ? 'checkmark-circle' : 'ellipse-outline'}
              size={14}
              color={inStockOnly ? '#FFFFFF' : '#64748B'}
            />
            <Text style={[styles.amazonPillTxt, inStockOnly && styles.amazonPillTxtWhite]}>
              In Stock
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setSizePickerOpen(true)}
            style={styles.amazonPill}
            activeOpacity={0.85}
          >
            <Text style={styles.amazonPillTxt}>Show: {pageSize}</Text>
            <Ionicons name="chevron-down" size={13} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </ScrollView>
      </View>

      <AmazonFilterModal
        visible={filterOpen}
        title="Filter & Sort Products"
        sections={filterSections}
        onApply={(next) => {
          setSelectedSub(
            next.subCategory && next.subCategory !== '__all__' ? next.subCategory : undefined
          );
          setInStockOnly(next.availability === 'in_stock');
          if (next.sortBy) {
            setSortBy(next.sortBy as typeof sortBy);
          }
        }}
        onResetAll={() => {
          setSelectedSub(undefined);
          setInStockOnly(false);
          setSortBy('newest');
        }}
        onClose={() => setFilterOpen(false)}
      />

      <AmazonPickerSheet
        visible={sortPickerOpen}
        title="Sort Products By"
        options={sortOptions}
        selectedId={sortBy}
        onSelect={(id) => setSortBy(id as typeof sortBy)}
        onClose={() => setSortPickerOpen(false)}
      />

      <AmazonPickerSheet
        visible={sizePickerOpen}
        title="Products Per Page"
        options={pageSizeChoices}
        selectedId={String(pageSize)}
        onSelect={(id) => setPageSize(Number(id) || 20)}
        onClose={() => setSizePickerOpen(false)}
      />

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
  amazonBarWrap: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  amazonBar: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  amazonFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  amazonFilterBtnActive: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0F766E',
  },
  amazonFilterTxt: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  amazonFilterTxtActive: { color: '#0F766E' },
  filterCountPill: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  filterCountTxt: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  amazonPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  amazonPillSelected: {
    backgroundColor: '#F0FDFA',
    borderColor: '#0F766E',
  },
  amazonPillStock: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  amazonPillTxt: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  amazonPillTxtSelected: { color: '#0F766E' },
  amazonPillTxtWhite: { color: '#FFFFFF' },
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
