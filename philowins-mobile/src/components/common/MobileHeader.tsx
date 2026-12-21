import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PhilowinsBrand } from './PhilowinsBrand';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, QuickCategory } from '../../types/api.types';

interface MobileHeaderProps {
  cartCount: number;
  userLabel?: string;
  categories?: QuickCategory[];
  activeSegment?: CatalogSegment;
  initialQuery?: string;
  onSearchSubmit: (q: string) => void;
  onPressCart: () => void;
  onPressAccount: () => void;
  onPressLogo?: () => void;
  onSelectCategory?: (segment: CatalogSegment) => void;
}

const DEFAULT_CATS: QuickCategory[] = [
  { id: 'mens', label: 'Men', icon: 'shirt-outline' },
  { id: 'womens', label: 'Women', icon: 'sparkles-outline' },
  { id: 'girls', label: 'Baby Girl', icon: 'rose-outline' },
  { id: 'boys', label: 'Baby Boy', icon: 'happy-outline' },
  { id: 'electronics', label: 'Electronics', icon: 'headset-outline' },
];

const CATEGORY_TILE_VISUALS: Record<
  CatalogSegment,
  { icon: keyof typeof Ionicons.glyphMap; color: string }
> = {
  mens: { icon: 'shirt', color: '#1D4ED8' },
  womens: { icon: 'sparkles', color: '#2563EB' },
  girls: { icon: 'rose', color: '#E11D48' },
  boys: { icon: 'happy', color: '#0284C7' },
  electronics: { icon: 'headset', color: '#1E293B' },
};

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  cartCount,
  userLabel,
  categories = DEFAULT_CATS,
  activeSegment,
  initialQuery = '',
  onSearchSubmit,
  onPressCart,
  onPressAccount,
  onPressLogo,
  onSelectCategory,
}) => {
  const { isTablet } = useResponsiveLayout();
  const [query, setQuery] = useState(initialQuery);

  const handleSubmit = () => {
    const trimmed = query.trim();
    if (trimmed) onSearchSubmit(trimmed);
  };

  const searchBar = (
    <View style={[styles.searchBox, isTablet && styles.searchBoxTablet]}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSubmit}
        placeholder="Search products..."
        placeholderTextColor={COLORS.textSecondary}
        returnKeyType="search"
        style={styles.searchInput}
      />
      {query.length > 0 && (
        <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={handleSubmit} style={styles.searchSubmitBtn} accessibilityLabel="Search">
        <Ionicons name="search" size={19} color={COLORS.textPrimary} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeTop}>
      {/* Row 1: Extracted Bag Logo + Dosis Wordmark, (inline search on Tablet), Cart & Login */}
      <View style={[styles.topRow, isTablet && styles.topRowTablet]}>
        <TouchableOpacity
          onPress={onPressLogo}
          disabled={!onPressLogo}
          activeOpacity={0.85}
        >
          <PhilowinsBrand compact={!isTablet} />
        </TouchableOpacity>

        {isTablet && <View style={styles.inlineSearchWrap}>{searchBar}</View>}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={onPressCart}
            style={styles.iconBtn}
            accessibilityLabel="Shopping Cart"
          >
            <Ionicons name="cart-outline" size={24} color={COLORS.textInverse} />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onPressAccount}
            style={styles.accountBtn}
            accessibilityLabel="Account or Login"
          >
            <Ionicons name="person-circle-outline" size={23} color={COLORS.textInverse} />
            <Text style={styles.userMini} numberOfLines={1}>
              {userLabel || 'Login'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Mobile Search Row */}
      {!isTablet && <View style={styles.searchWrapper}>{searchBar}</View>}

      {/* Charcoal Strip Holding Crisp White Rounded-Square Category Icon Tiles */}
      {onSelectCategory && (
        <View style={styles.categoryTray}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.categoryList,
              isTablet && styles.categoryListTablet,
            ]}
          >
            {categories.map((cat) => {
              const selected = activeSegment === cat.id;
              const visual = CATEGORY_TILE_VISUALS[cat.id] || {
                icon: 'pricetag',
                color: '#1D4ED8',
              };
              return (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => onSelectCategory(cat.id)}
                  style={styles.catTileItem}
                  activeOpacity={0.82}
                >
                  <View
                    style={[
                      styles.catWhiteSquare,
                      isTablet && styles.catWhiteSquareTablet,
                      selected && styles.catWhiteSquareActive,
                    ]}
                  >
                    <Ionicons
                      name={visual.icon}
                      size={isTablet ? 22 : 20}
                      color={visual.color}
                    />
                  </View>
                  <Text
                    style={[styles.catLabel, selected && styles.catLabelActive]}
                    numberOfLines={1}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: COLORS.charcoalDark,
  },
  topRow: {
    height: 50,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topRowTablet: {
    height: 60,
    paddingHorizontal: SPACING.lg,
  },
  inlineSearchWrap: {
    flex: 1,
    maxWidth: 560,
    marginHorizontal: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    minWidth: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  accountBtn: {
    height: 38,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  userMini: {
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 90,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: -1,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '900',
  },
  searchWrapper: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  searchBox: {
    height: 40,
    borderRadius: RADIUS.sm + 2,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  searchBoxTablet: {
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  clearBtn: {
    paddingHorizontal: 6,
  },
  searchSubmitBtn: {
    width: 46,
    height: '100%',
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTray: {
    backgroundColor: COLORS.charcoalMid,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#484848',
  },
  categoryList: {
    paddingHorizontal: SPACING.md,
    gap: 12,
    flexGrow: 1,
    justifyContent: 'space-around',
  },
  categoryListTablet: {
    justifyContent: 'center',
    gap: 20,
  },
  catTileItem: {
    alignItems: 'center',
    gap: 4,
    minWidth: 56,
  },
  catWhiteSquare: {
    width: 48,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  catWhiteSquareTablet: {
    width: 56,
    height: 42,
  },
  catWhiteSquareActive: {
    borderColor: COLORS.brandAmber,
  },
  catLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#E5E7EB',
  },
  catLabelActive: {
    color: COLORS.brandYellow,
    fontWeight: '800',
  },
});
