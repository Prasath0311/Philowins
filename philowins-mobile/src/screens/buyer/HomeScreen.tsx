import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { productsApi } from '../../api/endpoints';
import { MobileHeader } from '../../components/common/MobileHeader';
import {
  BalancedElectronicsSection,
  BrowseActivityStrip,
  GoldenBento2x2Card,
  GoldProductCarouselSection,
  HeroBannerCarousel,
  PromoBannerStrip,
  StoreFooterBar,
  TrustAssurancesGrid,
} from '../../components/home/HomeSections';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, HomeFeedResponse } from '../../types/api.types';

interface HomeScreenProps {
  onNavigateProduct: (categoryId: string) => void;
  onNavigateSegment: (segment: CatalogSegment) => void;
  onNavigateSearch: (query: string) => void;
  onNavigateCart: () => void;
  onNavigateAccount: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateProduct,
  onNavigateSegment,
  onNavigateSearch,
  onNavigateCart,
  onNavigateAccount,
}) => {
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { isTablet } = useResponsiveLayout();
  const [homeData, setHomeData] = useState<HomeFeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const feed = await productsApi.getHome();
      setHomeData(feed);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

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
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.charcoalDark} />
          <Text style={styles.statusText}>Loading Philowins storefront...</Text>
        </View>
      ) : error && !homeData ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => void loadData(false)} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : homeData ? (
        <ScrollView
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} />
          }
          contentContainerStyle={styles.scrollContent}
        >
          <HeroBannerCarousel slides={homeData.heroSlides} onPressSlide={onNavigateSegment} />

          <PromoBannerStrip strips={homeData.promoStrips} onPressStrip={onNavigateSegment} />

          {isTablet ? (
            <View style={styles.bentoTabletGrid}>
              {homeData.bentoSections.map((bento) => (
                <GoldenBento2x2Card
                  key={bento.id}
                  section={bento}
                  inGrid
                  onPressProduct={onNavigateProduct}
                  onPressExplore={onNavigateSegment}
                />
              ))}
            </View>
          ) : (
            homeData.bentoSections.map((bento) => (
              <GoldenBento2x2Card
                key={bento.id}
                section={bento}
                onPressProduct={onNavigateProduct}
                onPressExplore={onNavigateSegment}
              />
            ))
          )}

          <BalancedElectronicsSection
            section={homeData.electronicsShowcase}
            onPressProduct={onNavigateProduct}
            onPressExplore={onNavigateSegment}
          />

          {homeData.carousels.map((car) => (
            <GoldProductCarouselSection
              key={car.id}
              section={car}
              onPressProduct={onNavigateProduct}
              onPressExplore={onNavigateSegment}
            />
          ))}

          <BrowseActivityStrip
            items={homeData.browseHistory}
            onPressProduct={onNavigateProduct}
          />

          <TrustAssurancesGrid badges={homeData.trustBadges} />

          <StoreFooterBar
            onNavigateSegment={onNavigateSegment}
            onNavigateAccount={onNavigateAccount}
          />
        </ScrollView>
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
  bentoTabletGrid: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
});
