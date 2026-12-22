import React, { useCallback, useEffect, useRef, useState } from 'react';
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
        {(['all', 'apparel', 'electronics'] as const).map((f) => (
          <PressableScale
            key={f}
            onPress={() => applyFilter(f)}
            haptic="selection"
            style={[styles.filterChip, segmentFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, segmentFilter === f && styles.filterTextActive]}>
              {f === 'all' ? 'All Products' : f === 'apparel' ? 'Apparel' : 'Electronics'}
            </Text>
          </PressableScale>
        ))}

        <View style={styles.filterDivider} />

        <PressableScale
          onPress={toggleStock}
          haptic="selection"
          style={[styles.filterChip, inStockOnly && styles.filterChipStock]}
        >
          <Text style={[styles.filterText, inStockOnly && styles.filterTextActive]}>
            In Stock
          </Text>
        </PressableScale>

        {(
          [
            ['relevance', 'Best Match'],
            ['price_asc', 'Price ↑'],
            ['price_desc', 'Price ↓'],
            ['discount_desc', 'Discount'],
          ] as const
        ).map(([id, label]) => (
          <PressableScale
            key={id}
            onPress={() => applySort(id)}
            haptic="selection"
            style={[styles.filterChip, sortBy === id && styles.filterChipActive]}
          >
            <Text style={[styles.filterText, sortBy === id && styles.filterTextActive]}>
              {label}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>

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
    paddingVertical: 10,
  },
  filterDivider: { width: 1, height: 20, backgroundColor: COLORS.border, marginHorizontal: 2 },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  filterChipActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  filterChipStock: { backgroundColor: '#15803D', borderColor: '#15803D' },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary },
  filterTextActive: { color: COLORS.textInverse },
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
