import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { apiClient } from '../../api/client';
import { productsApi } from '../../api/endpoints';
import { MobileHeader } from '../../components/common/MobileHeader';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton';
import { ErrorView } from '../../components/common/StateViews';
import {
  BalancedElectronicsSection,
  BrowseActivityStrip,
  GoldenBento2x2Card,
  GoldProductCarouselSection,
  HeroAndPromoShowcase,
  StoreFooterBar,
  TrustAssurancesGrid,
} from '../../components/home/HomeSections';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, HomeFeedResponse, ProductCardItem } from '../../types/api.types';

interface HomeScreenProps {
  onNavigateProduct: (categoryId: string) => void;
  onNavigateSegment: (segment: CatalogSegment) => void;
  onNavigateSearch: (query: string) => void;
  onNavigateCart: () => void;
  onNavigateAccount: () => void;
}

type LazyHomeItem =
  | { key: string; kind: 'bento_single'; index: number }
  | { key: string; kind: 'electronics' }
  | { key: string; kind: 'carousel'; index: number }
  | { key: string; kind: 'history' }
  | { key: string; kind: 'trust' }
  | { key: string; kind: 'footer' };

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateProduct,
  onNavigateSegment,
  onNavigateSearch,
  onNavigateCart,
  onNavigateAccount,
}) => {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { bentoPerRow } = useResponsiveLayout();
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [browseHistory, setBrowseHistory] = useState<ProductCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastLoadedAtRef = useRef(0);
  const inFlightRef = useRef(false);

  const loadData = useCallback(async (isRefresh = false, silent = false) => {
    if (inFlightRef.current && silent) return;
    inFlightRef.current = true;
    if (!silent) {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
    }

    try {
      const feed = await productsApi.getHome();
      setHomeData(feed);
      lastLoadedAtRef.current = Date.now();
    } catch (err) {
      if (!silent) {
        setError((err as Error).message);
      }
    } finally {
      inFlightRef.current = false;
      if (!silent) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const triggerSilentRefresh = useCallback(() => {
    if (Date.now() - lastLoadedAtRef.current < 4000) return;
    void loadData(false, true);
  }, [loadData]);

  useEffect(() => {
    void loadData(false, false);
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (lastLoadedAtRef.current > 0) {
        triggerSilentRefresh();
      }
    }, [triggerSilentRefresh])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && lastLoadedAtRef.current > 0) {
        triggerSilentRefresh();
      }
    });

    let cleanupWeb: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onFocus = () => {
        if (lastLoadedAtRef.current > 0) {
          triggerSilentRefresh();
        }
      };
      const onVisibilityChange = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible' && lastLoadedAtRef.current > 0) {
          triggerSilentRefresh();
        }
      };
      window.addEventListener('focus', onFocus);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }
      cleanupWeb = () => {
        window.removeEventListener('focus', onFocus);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
      };
    }

    return () => {
      sub.remove();
      cleanupWeb?.();
    };
  }, [triggerSilentRefresh]);

  // Load browse history lazily without delaying first home paint
  useEffect(() => {
    if (!user || user.role !== 'customer') {
      setBrowseHistory([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      apiClient
        .get('/products/browse-history')
        .then((res) => {
          if (active) setBrowseHistory(res.data?.data?.items || []);
        })
        .catch(() => undefined);
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user]);

  const lazySections = useMemo<LazyHomeItem[]>(() => {
    if (!homeData) return [];
    const list: LazyHomeItem[] = [];

    if (bentoPerRow === 1) {
      // On phone, render remaining bentos (2 & 3) lazily below fold
      homeData.bentoSections.slice(2).forEach((b, idx) => {
        list.push({ key: b.id, kind: 'bento_single', index: idx + 2 });
      });
    }

    if (homeData.electronicsShowcase?.items?.length) {
      list.push({ key: 'elec', kind: 'electronics' });
    }
    homeData.carousels.forEach((c, idx) => {
      list.push({ key: c.id, kind: 'carousel', index: idx });
    });
    if (browseHistory.length > 0) {
      list.push({ key: 'history', kind: 'history' });
    }
    list.push({ key: 'trust', kind: 'trust' });
    list.push({ key: 'footer', kind: 'footer' });
    return list;
  }, [homeData, bentoPerRow, browseHistory.length]);

  const listHeader = useMemo(() => {
    if (!homeData) return undefined;
    const aboveFoldBentos =
      bentoPerRow === 1 ? homeData.bentoSections.slice(0, 2) : homeData.bentoSections;

    return (
      <View>
        <HeroAndPromoShowcase
          slides={homeData.heroSlides}
          strips={homeData.promoStrips}
          onPressSegment={onNavigateSegment}
        />

        {bentoPerRow > 1 ? (
          <View style={styles.bentoMultiGrid}>
            {aboveFoldBentos.map((bento) => (
              <GoldenBento2x2Card
                key={bento.id}
                section={bento}
                columnsPerRow={bentoPerRow === 4 ? 4 : 2}
                onPressProduct={onNavigateProduct}
                onPressExplore={onNavigateSegment}
              />
            ))}
          </View>
        ) : (
          aboveFoldBentos.map((bento) => (
            <GoldenBento2x2Card
              key={bento.id}
              section={bento}
              columnsPerRow={1}
              onPressProduct={onNavigateProduct}
              onPressExplore={onNavigateSegment}
            />
          ))
        )}
      </View>
    );
  }, [homeData, bentoPerRow, onNavigateProduct, onNavigateSegment]);

  const renderLazySection = useCallback(
    ({ item }: { item: LazyHomeItem }) => {
      if (!homeData) return null;
      switch (item.kind) {
        case 'bento_single': {
          const bento = homeData.bentoSections[item.index];
          return bento ? (
            <GoldenBento2x2Card
              section={bento}
              columnsPerRow={1}
              onPressProduct={onNavigateProduct}
              onPressExplore={onNavigateSegment}
            />
          ) : null;
        }
        case 'electronics':
          return (
            <BalancedElectronicsSection
              section={homeData.electronicsShowcase}
              onPressProduct={onNavigateProduct}
              onPressExplore={onNavigateSegment}
            />
          );
        case 'carousel': {
          const car = homeData.carousels[item.index];
          return car ? (
            <GoldProductCarouselSection
              section={car}
              onPressProduct={onNavigateProduct}
              onPressExplore={onNavigateSegment}
            />
          ) : null;
        }
        case 'history':
          return (
            <BrowseActivityStrip items={browseHistory} onPressProduct={onNavigateProduct} />
          );
        case 'trust':
          return <TrustAssurancesGrid badges={homeData.trustBadges} />;
        case 'footer':
          return (
            <StoreFooterBar
              onNavigateSegment={onNavigateSegment}
              onNavigateAccount={onNavigateAccount}
            />
          );
      }
    },
    [homeData, browseHistory, onNavigateProduct, onNavigateSegment, onNavigateAccount]
  );

  return (
    <View style={styles.root}>
      <MobileHeader
        cartCount={itemCount}
        userLabel={user ? user.userName || user.mobile.slice(-4) : 'Login'}
        categories={homeData?.quickCategories}
        onSearchSubmit={onNavigateSearch}
        onPressCart={onNavigateCart}
        onPressAccount={onNavigateAccount}
        onSelectCategory={onNavigateSegment}
      />

      {loading && !homeData ? (
        <ProductGridSkeleton count={6} label="Loading Philowins storefront..." />
      ) : error && !homeData ? (
        <ErrorView
          message={error}
          onRetry={() => void loadData(false)}
          retryLabel="Retry"
        />
      ) : homeData ? (
        <FlatList
          data={lazySections}
          keyExtractor={(item) => item.key}
          ListHeaderComponent={listHeader}
          renderItem={renderLazySection}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={4}
          removeClippedSubviews={Platform.OS === 'android'}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} />
          }
          contentContainerStyle={styles.scrollContent}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  statusText: { marginTop: 10, color: COLORS.textSecondary, fontSize: 13 },
  errorText: { color: COLORS.dangerRed, textAlign: 'center', marginBottom: 12 },
  retryBtn: {
    backgroundColor: COLORS.brandAmber,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryText: { fontWeight: '800', color: COLORS.textPrimary },
  scrollContent: { paddingBottom: 12 },
  bentoMultiGrid: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
});
