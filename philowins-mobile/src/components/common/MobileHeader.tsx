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
import { BounceOnChange } from '../../ui';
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
  { id: 'mens', label: 'MENS', icon: 'shirt-outline' },
  { id: 'womens', label: 'WOMENS', icon: 'sparkles-outline' },
  { id: 'girls', label: 'FEMALE KIDS', icon: 'rose-outline' },
  { id: 'boys', label: 'MALE KIDS', icon: 'happy-outline' },
  { id: 'electronics', label: 'ELECTRONICS', icon: 'headset-outline' },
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
      {isTablet && (
        <View style={styles.scopeChip}>
          <Text style={styles.scopeText}>All</Text>
        </View>
      )}
      <TextInput
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSubmit}
        placeholder="Search Philowins products..."
        placeholderTextColor={COLORS.textSecondary}
        returnKeyType="search"
        style={styles.searchInput}
      />
      {query.length > 0 && (
        <TouchableOpacity
          onPress={() => setQuery('')}
          style={styles.clearBtn}
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>
      )}
      <TouchableOpacity
        onPress={handleSubmit}
        style={styles.searchSubmitBtn}
        accessibilityLabel="Search"
      >
        <Ionicons name="search" size={19} color={COLORS.textPrimary} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeTop}>
      <View style={[styles.topRow, isTablet && styles.topRowTablet]}>
        <TouchableOpacity onPress={onPressLogo} disabled={!onPressLogo} activeOpacity={0.85}>
          <PhilowinsBrand compact={!isTablet} />
        </TouchableOpacity>

        {isTablet && <View style={styles.inlineSearchWrap}>{searchBar}</View>}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={onPressCart}
            style={styles.iconBtn}
            accessibilityLabel="Shopping Cart"
          >
            <View style={styles.cartIconWrap}>
              <Ionicons name="cart-outline" size={24} color={COLORS.textInverse} />
              {cartCount > 0 ? (
                <BounceOnChange triggerKey={cartCount} style={styles.badgeWrap}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                  </View>
                </BounceOnChange>
              ) : null}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onPressAccount}
            style={styles.accountBtn}
            accessibilityLabel="Account or Login"
          >
            <Ionicons name="person-circle-outline" size={22} color={COLORS.textInverse} />
            <Text style={styles.userMini} numberOfLines={1}>
              {userLabel || 'Login'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {!isTablet && <View style={styles.searchWrapper}>{searchBar}</View>}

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
                  style={[styles.catChipBtn, selected && styles.catChipBtnActive]}
                  activeOpacity={0.82}
                >
                  <View style={[styles.catMiniTile, selected && styles.catMiniTileActive]}>
                    <Ionicons name={visual.icon} size={14} color={visual.color} />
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
    marginHorizontal: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    minWidth: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartIconWrap: {
    position: 'relative',
    width: 30,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeWrap: {
    position: 'absolute',
    top: -4,
    right: -6,
    zIndex: 2,
  },
  accountBtn: {
    minHeight: 44,
    height: 44,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  userMini: {
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 96,
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.charcoalDark,
  },
  badgeText: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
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
  scopeChip: {
    height: '100%',
    paddingHorizontal: 12,
    backgroundColor: '#F3F4F6',
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
    justifyContent: 'center',
  },
  scopeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4B5563',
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
    backgroundColor: '#2B2B2B',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#484848',
  },
  categoryList: {
    paddingHorizontal: SPACING.md,
    gap: 10,
    flexGrow: 1,
    alignItems: 'center',
  },
  categoryListTablet: {
    justifyContent: 'center',
    gap: 18,
  },
  catChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChipBtnActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: COLORS.brandAmber,
  },
  catMiniTile: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catMiniTileActive: {
    borderWidth: 1,
    borderColor: COLORS.brandAmber,
  },
  catLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F3F4F6',
    letterSpacing: 0.3,
  },
  catLabelActive: {
    color: COLORS.brandYellow,
  },
});
