import React, { useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { PhilowinsBrand } from '../common/PhilowinsBrand';
import { PriceBlock } from '../common/PriceBlock';
import { SmartProductImage } from '../common/SmartProductImage';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type {
  BentoSection,
  CarouselSection,
  CatalogSegment,
  HeroSlide,
  ProductCardItem,
  PromoStrip,
  TrustBadge,
} from '../../types/api.types';

export const HeroBannerCarousel: React.FC<{
  slides: HeroSlide[];
  onPressSlide: (segment: CatalogSegment) => void;
}> = ({ slides, onPressSlide }) => {
  const { contentWidth, isTablet } = useResponsiveLayout();
  const [activeIndex, setActiveIndex] = useState(0);
  const slideWidth = Math.max(contentWidth - SPACING.md * 2, 260);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (slideWidth + SPACING.md));
    if (idx >= 0 && idx < slides.length) setActiveIndex(idx);
  };

  return (
    <View style={styles.heroWrap}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScroll}
        snapToInterval={slideWidth + SPACING.md}
        decelerationRate="fast"
        contentContainerStyle={styles.heroScroller}
      >
        {slides.map((slide, idx) => (
          <TouchableOpacity
            key={slide.id}
            activeOpacity={0.92}
            onPress={() => onPressSlide(slide.targetSegment)}
            style={[
              styles.heroCard,
              {
                width: slideWidth,
                backgroundColor: slide.backgroundColor || '#EDE7F6',
                minHeight: isTablet ? 210 : 162,
              },
            ]}
          >
            <View style={styles.heroLeft}>
              <View style={styles.heroEyebrow}>
                <Ionicons name="sparkles" size={12} color="#7C3AED" />
                <Text style={styles.heroEyebrowText}>PHILOWINS FEATURED</Text>
              </View>
              <Text style={[styles.heroTitle, isTablet && styles.heroTitleTablet]}>
                {slide.title}
              </Text>
              <Text style={[styles.heroSubtitle, isTablet && styles.heroSubtitleTablet]}>
                {slide.subtitle}
              </Text>
              <View
                style={[
                  styles.heroCta,
                  { backgroundColor: slide.accentColor || COLORS.brandAmber },
                ]}
              >
                <Text style={styles.heroCtaText}>{slide.ctaLabel}</Text>
              </View>
            </View>

            <View style={[styles.heroVisualCol, isTablet && styles.heroVisualColTablet]}>
              <View style={[styles.heroOuterRing, isTablet && styles.heroOuterRingTablet]}>
                <View style={[styles.heroInnerCircle, isTablet && styles.heroInnerCircleTablet]}>
                  <Ionicons
                    name={idx === 1 ? 'headset' : idx === 2 ? 'shirt' : 'bag-handle'}
                    size={isTablet ? 52 : 38}
                    color="#7C3AED"
                  />
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {slides.length > 1 && (
        <View style={styles.heroDots}>
          {slides.map((s, i) => (
            <View
              key={s.id}
              style={[styles.heroDot, i === activeIndex && styles.heroDotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
};

export const PromoBannerStrip: React.FC<{
  strips: PromoStrip[];
  onPressStrip: (segment: CatalogSegment) => void;
}> = ({ strips, onPressStrip }) => {
  const { isTablet } = useResponsiveLayout();

  return (
    <View style={[styles.stripGroup, isTablet && styles.stripGroupTablet]}>
      {strips.map((strip) => (
        <TouchableOpacity
          key={strip.id}
          onPress={() => onPressStrip(strip.targetSegment)}
          style={[
            styles.promoStrip,
            { backgroundColor: strip.stripBg || '#F4F1EA' },
            isTablet && styles.promoStripTablet,
          ]}
          activeOpacity={0.86}
        >
          <View style={styles.promoLeft}>
            <Text style={styles.promoTitle}>{strip.title}</Text>
            <View style={styles.promoBottomRow}>
              <Text style={styles.promoHighlight}>{strip.highlight}</Text>
              <View style={[styles.promoPill, { backgroundColor: strip.badgeBg || COLORS.navyPill }]}>
                <Text style={styles.promoPillText}>{strip.ctaLabel}</Text>
              </View>
            </View>
          </View>
          <View style={styles.promoIconCircle}>
            <Ionicons
              name={
                strip.targetSegment === 'womens'
                  ? 'rose-outline'
                  : strip.targetSegment === 'mens'
                    ? 'shirt-outline'
                    : 'happy-outline'
              }
              size={22}
              color={strip.badgeBg || COLORS.navyPill}
            />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export const GoldenBento2x2Card: React.FC<{
  section: BentoSection;
  onPressProduct: (categoryId: string) => void;
  onPressExplore: (segment: CatalogSegment) => void;
  inGrid?: boolean;
}> = ({ section, onPressProduct, onPressExplore, inGrid = false }) => {
  return (
    <LinearGradient
      colors={[COLORS.goldGradientTop, COLORS.goldGradientMid, COLORS.goldGradientBottom]}
      style={[styles.goldenContainer, inGrid && styles.goldenGridCard]}
    >
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle} numberOfLines={1}>
          {section.title}
        </Text>
        <TouchableOpacity onPress={() => onPressExplore(section.segment)}>
          <Text style={styles.seeMoreLink}>See all</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bentoGrid}>
        {section.items.slice(0, 4).map((item) => (
          <TouchableOpacity
            key={item.categoryId}
            onPress={() => onPressProduct(item.categoryId)}
            style={styles.bentoTile}
            activeOpacity={0.88}
          >
            <View style={styles.bentoBeigePill}>
              <Text style={styles.bentoBeigeText}>{item.dealLabel}</Text>
            </View>
            <SmartProductImage uri={item.imageUrl} style={styles.bentoImage} resizeMode="contain" />
            <Text style={styles.bentoLabel} numberOfLines={1}>
              {item.productName || item.categoryName}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </LinearGradient>
  );
};

export const BalancedElectronicsSection: React.FC<{
  section: CarouselSection;
  onPressProduct: (categoryId: string) => void;
  onPressExplore: (segment: CatalogSegment) => void;
}> = ({ section, onPressProduct, onPressExplore }) => {
  const { isTablet } = useResponsiveLayout();
  if (!section.items.length) return null;

  // Balanced even count (4 cards -> 2x2 on mobile, 4-across row on tablet; zero orphan slot)
  const balancedItems = section.items.slice(0, section.items.length >= 4 ? 4 : 2);

  return (
    <LinearGradient
      colors={[COLORS.goldGradientTop, COLORS.goldGradientMid, COLORS.goldGradientBottom]}
      style={styles.goldenContainer}
    >
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <TouchableOpacity onPress={() => onPressExplore('electronics')}>
          <Text style={styles.seeMoreLink}>Explore all</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bentoGrid}>
        {balancedItems.map((item) => (
          <TouchableOpacity
            key={item.categoryId}
            onPress={() => onPressProduct(item.categoryId)}
            style={[styles.elecTile, isTablet && styles.elecTileTablet]}
            activeOpacity={0.88}
          >
            <View style={styles.coralDealPill}>
              <Text style={styles.coralDealText}>{item.dealLabel}</Text>
            </View>
            <SmartProductImage uri={item.imageUrl} style={styles.elecImage} resizeMode="contain" />
            <Text style={styles.carouselTitle} numberOfLines={2}>
              {item.productName}
            </Text>
            <PriceBlock
              finalPrice={item.finalPrice}
              mrpPrice={item.price}
              discount={item.discount}
              compact
            />
          </TouchableOpacity>
        ))}
      </View>
    </LinearGradient>
  );
};

export const GoldProductCarouselSection: React.FC<{
  section: CarouselSection;
  onPressProduct: (categoryId: string) => void;
  onPressExplore: (segment: CatalogSegment) => void;
}> = ({ section, onPressProduct, onPressExplore }) => {
  const { isTablet } = useResponsiveLayout();
  if (!section.items.length) return null;
  const cardWidth = isTablet ? 186 : 156;

  return (
    <LinearGradient
      colors={[COLORS.goldGradientTop, COLORS.goldGradientMid, COLORS.goldGradientBottom]}
      style={styles.goldenContainer}
    >
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <TouchableOpacity onPress={() => onPressExplore(section.segment)}>
          <Text style={styles.seeMoreLink}>View all</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + 10}
        decelerationRate="fast"
        contentContainerStyle={styles.carouselContent}
      >
        {section.items.map((item) => (
          <TouchableOpacity
            key={item.categoryId}
            onPress={() => onPressProduct(item.categoryId)}
            style={[styles.carouselCard, { width: cardWidth }]}
            activeOpacity={0.88}
          >
            <View style={styles.coralDealPill}>
              <Text style={styles.coralDealText}>{item.dealLabel}</Text>
            </View>
            <SmartProductImage uri={item.imageUrl} style={styles.carouselImage} resizeMode="contain" />
            <Text style={styles.carouselTitle} numberOfLines={2}>
              {item.productName}
            </Text>
            <View style={styles.cardBottomPrice}>
              <PriceBlock
                finalPrice={item.finalPrice}
                mrpPrice={item.price}
                discount={item.discount}
                compact
              />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </LinearGradient>
  );
};

export const BrowseActivityStrip: React.FC<{
  items: ProductCardItem[];
  onPressProduct: (categoryId: string) => void;
}> = ({ items, onPressProduct }) => {
  if (!items.length) return null;

  return (
    <View style={styles.whiteSectionCard}>
      <Text style={styles.sectionTitle}>Based on your browsing activity</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.carouselContent, { paddingTop: 10 }]}
      >
        {items.map((item) => (
          <TouchableOpacity
            key={item.categoryId}
            onPress={() => onPressProduct(item.categoryId)}
            style={styles.historyCard}
            activeOpacity={0.88}
          >
            <SmartProductImage uri={item.imageUrl} style={styles.historyImage} resizeMode="contain" />
            <Text style={styles.carouselTitle} numberOfLines={2}>
              {item.productName}
            </Text>
            <PriceBlock finalPrice={item.finalPrice} mrpPrice={item.price} compact />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const TRUST_PASTEL_BG: Record<string, string> = {
  secure: '#DCFCE7',
  fast: '#FEF3C7',
  returns: '#DBEAFE',
  support: '#EDE9FE',
};

export const TrustAssurancesGrid: React.FC<{ badges: TrustBadge[] }> = ({ badges }) => {
  const { isTablet } = useResponsiveLayout();

  return (
    <View style={styles.whiteSectionCard}>
      <View style={styles.trustGrid}>
        {badges.map((b) => (
          <View key={b.id} style={[styles.trustTile, isTablet && styles.trustTileTablet]}>
            <View
              style={[
                styles.trustIconCircle,
                { backgroundColor: TRUST_PASTEL_BG[b.id] || '#F3F4F6' },
              ]}
            >
              <Ionicons
                name={(b.icon as keyof typeof Ionicons.glyphMap) || 'shield-checkmark'}
                size={22}
                color={b.color}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.trustTitle}>{b.title}</Text>
              <Text style={styles.trustSubtitle}>{b.subtitle}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

export const StoreFooterBar: React.FC<{
  onNavigateSegment: (segment: CatalogSegment) => void;
  onNavigateAccount: () => void;
}> = ({ onNavigateSegment, onNavigateAccount }) => (
  <View style={styles.footerBar}>
    <PhilowinsBrand compact />
    <Text style={styles.footerTagline}>
      Fashion, Kids & Smart Electronics · Multi-Vendor Storefront
    </Text>
    <View style={styles.footerLinks}>
      <TouchableOpacity onPress={() => onNavigateSegment('womens')}>
        <Text style={styles.footerLink}>Women</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => onNavigateSegment('mens')}>
        <Text style={styles.footerLink}>Men</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => onNavigateSegment('electronics')}>
        <Text style={styles.footerLink}>Electronics</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onNavigateAccount}>
        <Text style={styles.footerLink}>Account</Text>
      </TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  heroWrap: {
    marginTop: SPACING.md,
  },
  heroScroller: {
    paddingHorizontal: SPACING.md,
    gap: SPACING.md,
  },
  heroCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E2DCF5',
  },
  heroLeft: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  heroEyebrowText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#6D28D9',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1F2430',
    lineHeight: 25,
  },
  heroTitleTablet: {
    fontSize: 26,
    lineHeight: 32,
  },
  heroSubtitle: {
    fontSize: 12.5,
    color: '#4B5563',
    marginTop: 5,
  },
  heroSubtitleTablet: {
    fontSize: 14,
  },
  heroCta: {
    alignSelf: 'flex-start',
    marginTop: SPACING.md,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  heroCtaText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 0.4,
  },
  heroVisualCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroVisualColTablet: {
    paddingRight: 12,
  },
  heroOuterRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(124, 58, 237, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroOuterRingTablet: {
    width: 132,
    height: 132,
    borderRadius: 66,
  },
  heroInnerCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInnerCircleTablet: {
    width: 98,
    height: 98,
    borderRadius: 49,
  },
  heroDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
  },
  heroDotActive: {
    width: 18,
    backgroundColor: COLORS.brandAmber,
  },

  stripGroup: {
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.md,
    gap: SPACING.sm,
  },
  stripGroupTablet: {
    flexDirection: 'row',
    gap: 10,
  },
  promoStrip: {
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  promoStripTablet: {
    flex: 1,
  },
  promoLeft: {
    flex: 1,
  },
  promoTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  promoBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  promoHighlight: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.dealRed,
  },
  promoPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  promoPillText: {
    color: COLORS.textInverse,
    fontSize: 10.5,
    fontWeight: '800',
  },
  promoIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  goldenContainer: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
  },
  goldenGridCard: {
    marginHorizontal: 0,
    marginTop: 0,
    width: '49%',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  seeMoreLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1F2937',
    textDecorationLine: 'underline',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  bentoTile: {
    width: '48.2%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 8,
    alignItems: 'center',
  },
  bentoBeigePill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.bentoBeigeBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  bentoBeigeText: {
    color: COLORS.bentoBeigeText,
    fontSize: 10,
    fontWeight: '800',
  },
  bentoImage: {
    width: '100%',
    height: 112,
    marginTop: 4,
  },
  bentoLabel: {
    marginTop: 6,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  elecTile: {
    width: '48.2%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 10,
    justifyContent: 'space-between',
  },
  elecTileTablet: {
    width: '23.6%',
  },
  elecImage: {
    width: '100%',
    height: 122,
    marginVertical: 6,
  },
  coralDealPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.dealRedBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  coralDealText: {
    color: COLORS.textInverse,
    fontSize: 10,
    fontWeight: '800',
  },
  carouselContent: {
    gap: 10,
    paddingRight: 4,
  },
  carouselCard: {
    height: 252,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 10,
    justifyContent: 'space-between',
  },
  carouselImage: {
    width: '100%',
    height: 132,
  },
  carouselTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minHeight: 34,
    lineHeight: 17,
  },
  cardBottomPrice: {
    marginTop: 4,
  },
  whiteSectionCard: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyCard: {
    width: 148,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  historyImage: {
    width: '100%',
    height: 110,
  },
  trustGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  trustTile: {
    width: '48.2%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  trustTileTablet: {
    width: '23.8%',
  },
  trustIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  trustSubtitle: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  footerBar: {
    marginTop: SPACING.lg,
    backgroundColor: COLORS.charcoalDark,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    gap: 8,
  },
  footerTagline: {
    color: '#D1D5DB',
    fontSize: 12,
    textAlign: 'center',
  },
  footerLinks: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 4,
  },
  footerLink: {
    color: COLORS.brandYellow,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
