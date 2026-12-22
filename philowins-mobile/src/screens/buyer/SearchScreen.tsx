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
import type { ProductCardItem } from '../../types/api.types';
import { FadeIn, MOTION, PressableScale } from '../../ui';
import {
  clearRecentSearches,
  loadRecentSearches,
  removeRecentSearch,
  saveRecentSearch,
} from '../../utils/recentSearches';

type SearchSegmentFilter = 'all' | 'apparel' | 'electronics';
type SearchSort = 'relevance' | 'price_asc' | 'price_desc' | 'discount_desc';

const SEARCH_PAGE_SIZE = 20;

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
  const [segmentFilter, setSegmentFilter] = useState<SearchSegmentFilter>('all');
  const [sortBy, setSortBy] = useState<SearchSort>('relevance');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [items, setItems] = useState<ProductCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortPickerOpen, setSortPickerOpen] = useState(false);

  const requestIdRef = useRef(0);
  const segmentFilterRef = useRef<SearchSegmentFilter>(segmentFilter);
  const sortRef = useRef<SearchSort>(sortBy);
  const stockRef = useRef<boolean>(inStockOnly);
  segmentFilterRef.current = segmentFilter;
  sortRef.current = sortBy;
  stockRef.current = inStockOnly;

  useEffect(() => {
    void loadRecentSearches().then(setRecentSearches);
  }, []);

  const runSearch = useCallback(
    async (
      q: string,
      seg: SearchSegmentFilter,
      pageNum = 1,
      sortVal: SearchSort = sortRef.current,
      stockFlag: boolean = stockRef.current,
      append = false
    ) => {
      const trimmed = q.trim();
      if (!trimmed) {
        setItems([]);
        setTotalRecords(0);
        setPage(1);
        setError(null);
        setHasSearched(false);
        return;
      }

      const reqId = ++requestIdRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      setHasSearched(true);

      if (!append) {
        void saveRecentSearch(trimmed).then(setRecentSearches);
      }

      try {
        const res = await productsApi.search(trimmed, seg, {
          page: pageNum,
          pageSize: SEARCH_PAGE_SIZE,
          sortBy: sortVal,
          inStockOnly: stockFlag || undefined,
        });
        if (reqId !== requestIdRef.current) return;
        const nextTotal = Number(res.totalRecords ?? res.count ?? res.items?.length ?? 0);
        setTotalRecords(nextTotal);
        setPage(pageNum);
        setItems((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        if (!append) {
          setError((err as Error).message || 'Unable to complete product search.');
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      void runSearch(initialQuery, segmentFilterRef.current, 1);
    }
  }, [initialQuery, runSearch]);

  const applyFilter = (next: SearchSegmentFilter) => {
    setSegmentFilter(next);
    if (query.trim()) {
      void runSearch(query, next, 1, sortBy, inStockOnly, false);
    }
  };

  const applySort = (nextSort: SearchSort) => {
    setSortBy(nextSort);
    if (query.trim()) {
      void runSearch(query, segmentFilter, 1, nextSort, inStockOnly, false);
    }
  };

  const toggleStock = () => {
    const next = !inStockOnly;
    setInStockOnly(next);
    if (query.trim()) {
      void runSearch(query, segmentFilter, 1, sortBy, next, false);
    }
  };

  const sortOptions = useMemo(
    () => [
      { id: 'relevance', label: 'Best Match' },
      { id: 'price_asc', label: 'Price: Low to High' },
      { id: 'price_desc', label: 'Price: High to Low' },
      { id: 'discount_desc', label: 'Highest Discount' },
    ],
    []
  );

  const filterSections = useMemo<FilterSectionConfig[]>(
    () => [
      {
        key: 'department',
        title: 'Department',
        value: segmentFilter,
        options: [
          { id: 'all', label: 'All Products' },
          { id: 'apparel', label: 'Fashion & Apparel' },
          { id: 'electronics', label: 'Electronics' },
        ],
      },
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
      },
    ],
    [segmentFilter, inStockOnly, sortBy, sortOptions]
  );

  const activeFilterCount =
    (segmentFilter !== 'all' ? 1 : 0) + (inStockOnly ? 1 : 0) + (sortBy !== 'relevance' ? 1 : 0);

  const handleSelectRecent = (term: string) => {
    setQuery(term);
    void runSearch(term, segmentFilter, 1, sortBy, inStockOnly, false);
  };

  const handleRemoveRecent = (term: string) => {
    void removeRecentSearch(term).then(setRecentSearches);
  };

  const handleClearRecent = () => {
    void clearRecentSearches().then(setRecentSearches);
  };

  return (
    <View style={styles.root}>
      <MobileHeader
        cartCount={itemCount}
        userLabel={user?.userName || user?.mobile}
        initialQuery={query}
        onSearchSubmit={(q) => {
          setQuery(q);
          void runSearch(q, segmentFilter, 1, sortBy, inStockOnly, false);
        }}
        onPressCart={onPressCart}
        onPressAccount={onPressAccount}
        onPressLogo={onPressLogo}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBarScroll}
        contentContainerStyle={styles.filterBar}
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

        {(['all', 'apparel', 'electronics'] as const).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => applyFilter(f)}
            activeOpacity={0.84}
            style={[styles.filterChip, segmentFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, segmentFilter === f && styles.filterTextActive]}>
              {f === 'all' ? 'All' : f === 'apparel' ? 'Apparel' : 'Electronics'}
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          onPress={() => setSortPickerOpen(true)}
          style={[styles.filterChip, sortBy !== 'relevance' && styles.filterChipSelected]}
          activeOpacity={0.84}
        >
          <Text
            style={[
              styles.filterText,
              sortBy !== 'relevance' && styles.filterTextSelected,
            ]}
          >
            {sortBy === 'price_asc'
              ? 'Price: Low'
              : sortBy === 'price_desc'
                ? 'Price: High'
                : sortBy === 'discount_desc'
                  ? 'Discount'
                  : 'Sort'}
          </Text>
          <Ionicons
            name="chevron-down"
            size={13}
            color={sortBy !== 'relevance' ? '#0F766E' : COLORS.textSecondary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={toggleStock}
          activeOpacity={0.84}
          style={[styles.filterChip, inStockOnly && styles.filterChipStock]}
        >
          <Ionicons
            name={inStockOnly ? 'checkmark-circle' : 'ellipse-outline'}
            size={14}
            color={inStockOnly ? '#FFFFFF' : '#64748B'}
          />
          <Text style={[styles.filterText, inStockOnly && styles.filterTextWhite]}>
            In Stock
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <AmazonFilterModal
        visible={filterOpen}
        title="Filter & Sort Results"
        sections={filterSections}
        onApply={(next) => {
          const nextSeg = (next.department || 'all') as SearchSegmentFilter;
          const nextStock = next.availability === 'in_stock';
          const nextSort = (next.sortBy || 'relevance') as SearchSort;
          setSegmentFilter(nextSeg);
          setInStockOnly(nextStock);
          setSortBy(nextSort);
          if (query.trim()) {
            void runSearch(query, nextSeg, 1, nextSort, nextStock, false);
          }
        }}
        onResetAll={() => {
          setSegmentFilter('all');
          setInStockOnly(false);
          setSortBy('relevance');
          if (query.trim()) {
            void runSearch(query, 'all', 1, 'relevance', false, false);
          }
        }}
        onClose={() => setFilterOpen(false)}
      />

      <AmazonPickerSheet
        visible={sortPickerOpen}
        title="Sort Results By"
        options={sortOptions}
        selectedId={sortBy}
        onSelect={(id) => applySort(id as SearchSort)}
        onClose={() => setSortPickerOpen(false)}
      />

      {recentSearches.length > 0 ? (
        <View style={styles.recentWrap}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>Recent searches</Text>
            <TouchableOpacity onPress={handleClearRecent} hitSlop={8}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentRow}
          >
            {recentSearches.map((term) => (
              <View key={term} style={styles.recentPill}>
                <TouchableOpacity
                  onPress={() => handleSelectRecent(term)}
                  style={styles.recentTermBtn}
                >
                  <Ionicons name="time-outline" size={13} color={COLORS.textSecondary} />
                  <Text style={styles.recentTermText} numberOfLines={1}>
                    {term}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleRemoveRecent(term)}
                  style={styles.recentRemoveBtn}
                  accessibilityLabel={`Remove ${term} from recent searches`}
                >
                  <Ionicons name="close" size={13} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {loading ? (
        <ProductGridSkeleton count={6} label={`Searching "${query.trim()}"...`} />
      ) : error ? (
        <ErrorView
          message={error}
          onRetry={() => void runSearch(query, segmentFilter, 1, sortBy, inStockOnly, false)}
        />
      ) : (
        <FlatList
          key={gridColumns}
          data={items}
          keyExtractor={(item, idx) => `${item.segment}_${item.categoryId}_${idx}`}
          numColumns={gridColumns}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            items.length > 0 ? (
              <Text style={styles.countMeta}>
                Showing {items.length} of {totalRecords} results
              </Text>
            ) : undefined
          }
          ListFooterComponent={
            items.length < totalRecords ? (
              <PressableScale
                onPress={() =>
                  void runSearch(query, segmentFilter, page + 1, sortBy, inStockOnly, true)
                }
                disabled={loadingMore}
                haptic="light"
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator color={COLORS.navyDark} />
                ) : (
                  <Text style={styles.loadMoreText}>Load more results</Text>
                )}
              </PressableScale>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyView
              icon="search-outline"
              title={
                hasSearched && query.trim()
                  ? `No products matched "${query.trim()}"`
                  : 'Search Philowins'
              }
              subtitle={
                hasSearched && query.trim()
                  ? 'Try fewer words, another category filter, or check spelling.'
                  : 'Enter a product name, brand, or category in the search bar above.'
              }
              actionLabel={
                segmentFilter !== 'all' ? 'Search in All Products' : undefined
              }
              onAction={segmentFilter !== 'all' ? () => applyFilter('all') : undefined}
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
                  <SmartProductImage
                    uri={item.imageUrl}
                    style={styles.img}
                    resizeMode="contain"
                  />
                  <Text style={styles.brand} numberOfLines={1}>
                    {item.brandName || 'Philowins'}
                  </Text>
                  <Text style={styles.name} numberOfLines={2}>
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
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  filterBarScroll: {
    flexGrow: 0,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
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
  filterChip: {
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
  filterChipActive: { backgroundColor: '#FEF3C7', borderColor: '#D97706' },
  filterChipSelected: { backgroundColor: '#F0FDFA', borderColor: '#0F766E' },
  filterChipStock: { backgroundColor: '#15803D', borderColor: '#15803D' },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  filterTextActive: { color: COLORS.charcoalDark, fontWeight: '800' },
  filterTextSelected: { color: '#0F766E' },
  filterTextWhite: { color: '#FFFFFF' },
  countMeta: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8 },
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
  recentWrap: {
    backgroundColor: COLORS.surface,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    marginBottom: 6,
  },
  recentTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navyPill,
  },
  recentRow: {
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  recentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 10,
    paddingRight: 4,
  },
  recentTermBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingRight: 6,
    maxWidth: 160,
  },
  recentTermText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  recentRemoveBtn: {
    padding: 6,
  },
  list: { padding: SPACING.md, paddingBottom: 24 },
  row: { justifyContent: 'flex-start', gap: 10, marginBottom: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  img: { width: '100%', height: 138, backgroundColor: COLORS.surfaceMuted, borderRadius: 6 },
  brand: { fontSize: 11, fontWeight: '700', color: COLORS.navyPill, marginTop: 6 },
  name: { fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, marginVertical: 3, minHeight: 34 },
});
