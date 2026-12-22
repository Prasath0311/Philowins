import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cartApi, productsApi } from '../../api/endpoints';
import { PhilowinsBrand } from '../../components/common/PhilowinsBrand';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { ProductCardItem, ProductDetail } from '../../types/api.types';
import { PageDots, PressableScale, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

type DetailTab = 'details' | 'about' | 'additional';

const SPEC_LABELS: Record<string, string> = {
  gender: 'Ideal For',
  material: 'Material',
  pattern: 'Pattern',
  style: 'Style',
  fitType: 'Fit Type',
  pantLength: 'Length',
  sleeveType: 'Sleeve Type',
  neckStyle: 'Neck Style',
  closureType: 'Closure Type',
  manufacturer: 'Manufacturer',
  packer: 'Packer',
  itemWeight: 'Item Weight',
  includedComponents: 'Package',
  genericName: 'Generic Name',
  modelNumber: 'Model Number',
  modelName: 'Model Name',
  boxContents: 'In The Box',
  warranty: 'Warranty',
  bluetoothVersion: 'Bluetooth Version',
  bluetoothRange: 'Wireless Range',
  batteryCharge: 'Charging Time',
  batteryAverage: 'Battery Life',
  noiseControl: 'Noise Control',
  frequencyRange: 'Frequency Response',
  audioDriverType: 'Driver Type',
  audioDriverSize: 'Driver Size',
  soundMode: 'Sound Mode',
  outputPower: 'Output Power',
  country: 'Country of Origin',
};

const ADDITIONAL_KEYS = new Set([
  'manufacturer',
  'packer',
  'itemWeight',
  'includedComponents',
  'boxContents',
  'genericName',
  'warranty',
  'country',
]);

const ASSURANCE_ITEMS: Array<{
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}> = [
  { icon: 'shield-checkmark-outline', label: 'Secure Payment' },
  { icon: 'flash-outline', label: 'Fast Delivery' },
  { icon: 'cash-outline', label: 'Cash on Delivery' },
  { icon: 'refresh-circle-outline', label: 'Easy Returns' },
];

export const ProductDetailScreen: React.FC<{
  categoryId: string;
  onGoBack?: () => void;
  onSelectProduct?: (categoryId: string) => void;
  onSearchSubmit?: (query: string) => void;
  onPressAccount?: () => void;
  onRequireAuth: () => void;
  onGoToCart: () => void;
  onGoToCheckout: () => void;
}> = ({
  categoryId,
  onGoBack,
  onSelectProduct,
  onSearchSubmit,
  onPressAccount,
  onRequireAuth,
  onGoToCart,
  onGoToCheckout,
}) => {
  const { isTablet, contentWidth, width: winW } = useResponsiveLayout();
  const { user } = useAuth();
  const { itemCount, setCartState } = useCart();
  const toast = useToast();

  const mainScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const mobileGalleryRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const zoomRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const addLock = useRef(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [relatedItems, setRelatedItems] = useState<ProductCardItem[]>([]);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeImgIdx, setActiveImgIdx] = useState<number>(0);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DetailTab>('details');
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return () => {
      if (addedTimer.current) clearTimeout(addedTimer.current);
    };
  }, []);

  useEffect(() => {
    if (zoomOpen && winW > 0) {
      const id = requestAnimationFrame(() => {
        zoomRef.current?.scrollTo({ x: activeImgIdx * winW, animated: false });
      });
      return () => cancelAnimationFrame(id);
    }
  }, [zoomOpen, winW]);

  useEffect(() => {
    let active = true;
    setActiveImgIdx(0);
    setQuantity(1);
    setJustAdded(false);
    setActiveTab('details');
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });

    (async () => {
      setLoading(true);
      try {
        const data = await productsApi.getDetail(categoryId);
        if (!active) return;
        setProduct(data);
        const firstAvailable = data.sizes.find((s) => s.available)?.size || data.sizes[0]?.size || 'STD';
        setSelectedSize(firstAvailable);

        if (user?.role === 'customer') {
          productsApi.recordView(categoryId).catch(() => undefined);
        }

        // Load related "You May Also Like" items from same segment/category
        try {
          const primaryRes = await productsApi.listSegment(data.segment, {
            categoryName: data.categoryName || undefined,
            page: 1,
            pageSize: 12,
          });
          let candidates = (primaryRes.items || []).filter(
            (p) => p.categoryId !== data.categoryId
          );
          if (candidates.length < 6) {
            const broadRes = await productsApi.listSegment(data.segment, {
              page: 1,
              pageSize: 12,
            });
            const seen = new Set(candidates.map((c) => c.categoryId));
            for (const item of broadRes.items || []) {
              if (item.categoryId !== data.categoryId && !seen.has(item.categoryId)) {
                seen.add(item.categoryId);
                candidates.push(item);
              }
            }
          }
          if (active) setRelatedItems(candidates.slice(0, 8));
        } catch {
          if (active) setRelatedItems([]);
        }
      } catch (err) {
        if (active) showAlert('Product Unavailable', (err as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [categoryId, user]);

  const selectedSizeObj = useMemo(
    () => product?.sizes.find((s) => s.size === selectedSize),
    [product, selectedSize]
  );

  const maxOrderQty = useMemo(() => {
    const stock = selectedSizeObj ? selectedSizeObj.stock : product?.totalStock ?? 1;
    return Math.max(1, Math.min(10, stock || 1));
  }, [selectedSizeObj, product]);

  useEffect(() => {
    if (quantity > maxOrderQty) setQuantity(maxOrderQty);
  }, [maxOrderQty, quantity]);

  const specBuckets = useMemo(() => {
    const detailRows: Array<[string, string]> = [];
    const additionalRows: Array<[string, string]> = [];
    if (!product) return { detailRows, additionalRows };

    for (const [key, rawVal] of Object.entries(product.specs || {})) {
      const val = rawVal ? String(rawVal).trim() : '';
      if (!val) continue;
      const label = SPEC_LABELS[key] || key.replace(/([A-Z])/g, ' $1').trim();
      if (ADDITIONAL_KEYS.has(key)) {
        additionalRows.push([label, val]);
      } else {
        detailRows.push([label, val]);
      }
    }

    if (product.brandName) {
      additionalRows.unshift(['Brand', product.brandName]);
    }
    additionalRows.push(['Category Code', product.categoryId]);
    if (product.color) {
      detailRows.unshift(['Color', product.color]);
    }

    return { detailRows, additionalRows };
  }, [product]);

  const handleSelectImage = (idx: number) => {
    setActiveImgIdx(idx);
    if (!isTablet) {
      const slideW = Math.max(contentWidth - SPACING.md * 2, 260);
      mobileGalleryRef.current?.scrollTo({ x: idx * slideW, animated: true });
    }
  };

  const handleMobileGalleryScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const slideW = Math.max(contentWidth - SPACING.md * 2, 260);
    const idx = Math.round(e.nativeEvent.contentOffset.x / slideW);
    if (idx >= 0 && product && idx < product.images.length) {
      setActiveImgIdx(idx);
    }
  };

  const selectZoomImage = (idx: number) => {
    setActiveImgIdx(idx);
    if (winW > 0) {
      zoomRef.current?.scrollTo({ x: idx * winW, animated: true });
    }
  };

  const handleZoomScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!winW) return;
    const idx = Math.round(e.nativeEvent.contentOffset.x / winW);
    if (idx >= 0 && product && idx < product.images.length) {
      setActiveImgIdx(idx);
    }
  };

  const handleAddToCart = async (goCheckoutAfter: boolean) => {
    if (!user || user.role !== 'customer') {
      onRequireAuth();
      return;
    }
    if (!product || addLock.current || adding) return;
    addLock.current = true;
    setAdding(true);
    try {
      const updated = await cartApi.addItem({
        categoryId: product.categoryId,
        size: selectedSize || 'STD',
        quantity,
        color: product.color,
      });
      setCartState(updated);
      if (goCheckoutAfter) {
        onGoToCheckout();
      } else {
        setJustAdded(true);
        if (addedTimer.current) clearTimeout(addedTimer.current);
        addedTimer.current = setTimeout(() => setJustAdded(false), 1800);
        toast.success(`${product.productName} (${selectedSize || 'STD'} × ${quantity}) added`, {
          actionLabel: 'View Cart',
          onAction: onGoToCart,
        });
      }
    } catch (err) {
      const error = err as Error & { code?: string };
      if (error.code === 'ITEM_ALREADY_IN_CART') {
        if (goCheckoutAfter) onGoToCheckout();
        else {
          toast.info('This item and size is already in your cart.', {
            actionLabel: 'View Cart',
            onAction: onGoToCart,
          });
        }
      } else {
        showAlert('Unable to Add', error.message);
      }
    } finally {
      addLock.current = false;
      setAdding(false);
    }
  };

  const topAppHeader = (
    <SafeAreaView edges={['top']} style={styles.appHeaderSafe}>
      <View style={styles.appHeaderBar}>
        <View style={styles.appHeaderLeft}>
          {onGoBack && (
            <TouchableOpacity
              onPress={onGoBack}
              style={styles.headerBackBtn}
              accessibilityLabel="Back"
            >
              <Ionicons name="arrow-back" size={22} color={COLORS.textInverse} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onGoBack} disabled={!onGoBack} activeOpacity={0.85}>
            <PhilowinsBrand compact />
          </TouchableOpacity>
        </View>

        <View style={styles.appHeaderRight}>
          {onSearchSubmit && (
            <TouchableOpacity
              onPress={() => onSearchSubmit(product?.categoryName || product?.productName || '')}
              style={styles.headerIconBtn}
              accessibilityLabel="Search similar"
            >
              <Ionicons name="search-outline" size={21} color={COLORS.textInverse} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={onGoToCart}
            style={styles.headerIconBtn}
            accessibilityLabel="Cart"
          >
            <View style={styles.cartIconWrap}>
              <Ionicons name="cart-outline" size={23} color={COLORS.textInverse} />
              {itemCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{itemCount > 99 ? '99+' : itemCount}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          {onPressAccount && (
            <TouchableOpacity
              onPress={onPressAccount}
              style={styles.headerIconBtn}
              accessibilityLabel="Account"
            >
              <Ionicons name="person-circle-outline" size={22} color={COLORS.textInverse} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );

  if (loading || !product) {
    return (
      <View style={styles.root}>
        {topAppHeader}
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.charcoalDark} />
          <Text style={styles.loadingText}>Loading product details...</Text>
        </View>
      </View>
    );
  }

  const images = product.images.length ? product.images : [''];
  const currentUri = images[activeImgIdx] || images[0];
  const discountPct =
    product.discount > 0
      ? Math.round(product.discount)
      : product.price > product.finalPrice && product.price > 0
        ? Math.round(((product.price - product.finalPrice) / product.price) * 100)
        : 0;

  const avgRating = product.ratingSummary.averageRating || 0;
  const mobileSlideWidth = Math.max(contentWidth - SPACING.md * 2, 260);
  const packageText =
    product.specs?.includedComponents || product.specs?.boxContents || 'Pack of 1';
  const fitOrModelLabel =
    product.segment === 'electronics'
      ? product.specs?.modelName
        ? ['Model', product.specs.modelName]
        : null
      : product.specs?.fitType
        ? ['Fit Type', product.specs.fitType]
        : null;

  const mobileEvenCount = relatedItems.length - (relatedItems.length % 2);
  const mobileRelatedItems = relatedItems.slice(0, mobileEvenCount);

  const renderRelatedCard = (item: ProductCardItem, isCarousel: boolean) => {
    const relPct =
      item.discount > 0
        ? Math.round(item.discount)
        : item.price > item.finalPrice && item.price > 0
          ? Math.round(((item.price - item.finalPrice) / item.price) * 100)
          : 0;
    return (
      <TouchableOpacity
        key={item.categoryId}
        onPress={() => onSelectProduct?.(item.categoryId)}
        style={[
          styles.relatedCard,
          isCarousel ? styles.relatedCardCarousel : styles.relatedCardMobile,
        ]}
        activeOpacity={0.86}
      >
        {relPct > 0 && (
          <View style={styles.relatedDiscountTag}>
            <Text style={styles.relatedDiscountText}>{relPct}%</Text>
          </View>
        )}
        <SmartProductImage
          uri={item.imageUrl}
          style={styles.relatedImg}
          resizeMode="contain"
        />
        <Text style={styles.relatedTitle} numberOfLines={2}>
          {item.productName}
        </Text>
        <Text style={styles.relatedPrice}>{formatInr(item.finalPrice)}</Text>
        {item.price > item.finalPrice && (
          <Text style={styles.relatedMrp}>M.R.P {formatInr(item.price)}</Text>
        )}
      </TouchableOpacity>
    );
  };

  const galleryBlock = isTablet ? (
    <View style={styles.tabletGalleryPane}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.vertThumbList}
        style={styles.vertThumbRail}
      >
        {images.map((uri, idx) => {
          const active = idx === activeImgIdx;
          return (
            <PressableScale
              key={`${uri}_vt_${idx}`}
              onPress={() => setActiveImgIdx(idx)}
              haptic="selection"
              scaleTo={0.95}
              style={[styles.vertThumbBox, active && styles.thumbBoxActive]}
            >
              <SmartProductImage uri={uri} style={styles.thumbImg} resizeMode="contain" />
            </PressableScale>
          );
        })}
      </ScrollView>

      <TouchableOpacity
        activeOpacity={0.95}
        onPress={() => setZoomOpen(true)}
        style={styles.tabletMainImgBox}
      >
        <SmartProductImage
          uri={currentUri}
          style={styles.tabletMainImg}
          resizeMode="contain"
          fallbackIconSize={44}
        />
        <View style={styles.zoomFab}>
          <Ionicons name="expand-outline" size={18} color={COLORS.textPrimary} />
        </View>
      </TouchableOpacity>
    </View>
  ) : (
    <View style={styles.mobileGalleryPane}>
      <View style={styles.mobileMainImgWrap}>
        <ScrollView
          ref={mobileGalleryRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMobileGalleryScroll}
        >
          {images.map((uri, idx) => (
            <TouchableOpacity
              key={`${uri}_ms_${idx}`}
              activeOpacity={0.94}
              onPress={() => setZoomOpen(true)}
              style={[styles.mobileSlide, { width: mobileSlideWidth }]}
            >
              <SmartProductImage
                uri={uri}
                style={styles.mobileMainImg}
                resizeMode="contain"
                fallbackIconSize={42}
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity
          onPress={() => setZoomOpen(true)}
          style={styles.zoomFab}
          accessibilityLabel="Zoom product image"
        >
          <Ionicons name="expand-outline" size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <PageDots count={images.length} activeIndex={activeImgIdx} style={styles.galleryDots} />

      {images.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizThumbList}
        >
          {images.map((uri, idx) => {
            const active = idx === activeImgIdx;
            return (
              <PressableScale
                key={`${uri}_ht_${idx}`}
                onPress={() => handleSelectImage(idx)}
                haptic="selection"
                scaleTo={0.95}
                style={[styles.horizThumbBox, active && styles.thumbBoxActive]}
              >
                <SmartProductImage uri={uri} style={styles.thumbImg} resizeMode="contain" />
              </PressableScale>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  const detailsSummaryBlock = (
    <View style={isTablet ? styles.tabletSummaryPane : styles.mobileSummaryPane}>
      <Text style={styles.brandKicker}>
        {product.brandName || product.categoryName || 'Philowins Collection'}
      </Text>
      <Text style={[styles.productTitle, isTablet && styles.productTitleTablet]}>
        {product.productName}
      </Text>

      {/* Stars + Review Count + Stock */}
      <View style={styles.ratingRow}>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((star) => {
            const iconName: keyof typeof Ionicons.glyphMap =
              avgRating >= star
                ? 'star'
                : avgRating >= star - 0.5
                  ? 'star-half'
                  : 'star-outline';
            return <Ionicons key={star} name={iconName} size={16} color="#F59E0B" />;
          })}
        </View>
        <TouchableOpacity onPress={() => setActiveTab('about')}>
          <Text style={styles.reviewLink}>
            {avgRating > 0
              ? `${avgRating} (${product.ratingSummary.totalReviews})`
              : `(${product.ratingSummary.totalReviews} reviews)`}
          </Text>
        </TouchableOpacity>
        <View
          style={[
            styles.stockPill,
            product.totalStock <= 0 && styles.stockPillEmpty,
          ]}
        >
          <Text
            style={[
              styles.stockText,
              product.totalStock <= 0 && styles.stockTextEmpty,
            ]}
          >
            {product.totalStock > 0 ? `In Stock (${product.totalStock})` : 'Out of Stock'}
          </Text>
        </View>
      </View>

      {/* Price + MRP + % Off + Deal Of The Day Pill */}
      <View style={styles.priceHeroRow}>
        <Text style={styles.priceBig}>{formatInr(product.finalPrice)}</Text>
        {product.price > product.finalPrice && (
          <Text style={styles.priceMrp}>{formatInr(product.price)}</Text>
        )}
        {discountPct > 0 && (
          <Text style={styles.discountGreen}>{discountPct}% off</Text>
        )}
        {discountPct > 0 && (
          <View style={styles.dealOfDayPill}>
            <Text style={styles.dealOfDayText}>Deal Of the Day</Text>
          </View>
        )}
      </View>

      {/* Color Row */}
      {Boolean(product.color) && (
        <View style={styles.attrInlineRow}>
          <Text style={styles.attrLabel}>Color :</Text>
          <Text style={styles.attrValue}>{product.color}</Text>
        </View>
      )}

      {/* Size Selector */}
      <View style={styles.selectorGroup}>
        <View>
          <Text style={styles.attrLabel}>Size :</Text>
          {selectedSizeObj && (
            <Text style={styles.sizeStockHint}>{selectedSizeObj.stock} left</Text>
          )}
        </View>
        <View style={styles.sizeGrid}>
          {product.sizes.map((s) => {
            const selected = selectedSize === s.size;
            return (
              <TouchableOpacity
                key={s.size}
                disabled={!s.available}
                onPress={() => setSelectedSize(s.size)}
                style={[
                  styles.sizeChip,
                  selected && styles.sizeChipActive,
                  !s.available && styles.sizeChipDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.sizeText,
                    selected && styles.sizeTextActive,
                    !s.available && styles.sizeTextDisabled,
                  ]}
                >
                  {s.size}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Quantity Stepper */}
      <View style={styles.qtyRow}>
        <Text style={styles.attrLabel}>Quantity :</Text>
        <View style={styles.qtyStepper}>
          <TouchableOpacity
            onPress={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            style={[styles.qtyBtn, quantity <= 1 && styles.qtyBtnDisabled]}
            accessibilityLabel="Decrease quantity"
          >
            <Ionicons name="remove" size={16} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.qtyValue}>{quantity}</Text>
          <TouchableOpacity
            onPress={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
            disabled={quantity >= maxOrderQty || product.totalStock <= 0}
            style={[
              styles.qtyBtn,
              (quantity >= maxOrderQty || product.totalStock <= 0) && styles.qtyBtnDisabled,
            ]}
            accessibilityLabel="Increase quantity"
          >
            <Ionicons name="add" size={16} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Highlights mirroring reference layout */}
      <View style={styles.quickHighlights}>
        {fitOrModelLabel && (
          <View style={styles.attrInlineRow}>
            <Text style={styles.attrLabel}>{fitOrModelLabel[0]} :</Text>
            <Text style={styles.attrValue}>{fitOrModelLabel[1]}</Text>
          </View>
        )}
        <View style={styles.attrInlineRow}>
          <Text style={styles.attrLabel}>Package :</Text>
          <Text style={styles.attrValue}>{packageText}</Text>
        </View>
        <Text style={styles.returnPolicyNote}>* 7 days return policy</Text>
      </View>

      {/* Full-Pill Action Buttons */}
      <TouchableOpacity
        onPress={() => void handleAddToCart(false)}
        disabled={adding || product.totalStock <= 0}
        style={[
          styles.actionPill,
          styles.addToCartPill,
          (adding || product.totalStock <= 0) && styles.pillDisabled,
        ]}
        activeOpacity={0.86}
      >
        <Text style={styles.actionPillText}>
          {adding ? 'ADDING TO CART...' : justAdded ? 'ADDED TO CART ✓' : 'ADD TO CART'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => void handleAddToCart(true)}
        disabled={adding || product.totalStock <= 0}
        style={[
          styles.actionPill,
          styles.buyNowPill,
          (adding || product.totalStock <= 0) && styles.pillDisabled,
        ]}
        activeOpacity={0.86}
      >
        <Text style={styles.actionPillText}>BUY NOW</Text>
      </TouchableOpacity>

      {/* Compact 4-Icon Guarantee Strip */}
      <View style={styles.assuranceRow}>
        {ASSURANCE_ITEMS.map((item) => (
          <View key={item.label} style={styles.assuranceCell}>
            <View style={styles.assuranceIconWrap}>
              <Ionicons name={item.icon} size={22} color={COLORS.successGreen} />
            </View>
            <Text style={styles.assuranceText}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      {topAppHeader}

      <ScrollView
        ref={mainScrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          !isTablet && styles.scrollContentStickyPad,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Product Top Hero Section: Two-column on Tablet, App Stack on Phone */}
        <View style={[styles.heroCard, isTablet && styles.heroCardTablet]}>
          {galleryBlock}
          {detailsSummaryBlock}
        </View>

        {/* Tabbed Specs Panel: Product Details / About This Item / Additional Information */}
        <View style={styles.tabsSection}>
          <View style={styles.tabHeaderRow}>
            {(
              [
                { id: 'details', label: 'Product Details' },
                { id: 'about', label: 'About This Item' },
                { id: 'additional', label: 'Additional Info' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.tabBodyCard}>
            {activeTab === 'details' && (
              <View style={styles.bulletList}>
                <Text style={styles.tabSectionHeading}>Product details</Text>
                {specBuckets.detailRows.length === 0 ? (
                  <Text style={styles.mutedText}>
                    Detailed attributes are displayed in About This Item.
                  </Text>
                ) : (
                  specBuckets.detailRows.map(([label, val]) => (
                    <Text key={label} style={styles.bulletRow}>
                      • <Text style={styles.bulletKey}>{label} :</Text> {val}
                    </Text>
                  ))
                )}
              </View>
            )}

            {activeTab === 'about' && (
              <View style={styles.aboutBlock}>
                <Text style={styles.tabSectionHeading}>About this item</Text>
                <Text style={styles.descText}>
                  {product.description || 'Quality verified listing from Philowins marketplace.'}
                </Text>

                <Text style={styles.reviewsHeading}>
                  Customer Reviews ({product.ratingSummary.totalReviews})
                </Text>
                {product.recentReviews.length === 0 ? (
                  <Text style={styles.mutedText}>
                    No written reviews yet for {product.categoryId}.
                  </Text>
                ) : (
                  product.recentReviews.map((r, idx) => (
                    <View key={r.Id ?? r.id ?? idx} style={styles.reviewBox}>
                      <Text style={styles.reviewStars}>
                        ★ {r.RatingValue ?? r.ratingValue}/5
                      </Text>
                      <Text style={styles.reviewBody}>
                        {r.ReviewMessage ?? r.reviewMessage}
                      </Text>
                    </View>
                  ))
                )}
                <Text style={styles.dbNote}>
                  Note: Posting new reviews awaits DB stored procedure approval (`usp_InsertProductRating` `@ProductId INT` type constraint).
                </Text>
              </View>
            )}

            {activeTab === 'additional' && (
              <View style={styles.bulletList}>
                <Text style={styles.tabSectionHeading}>Additional information</Text>
                {specBuckets.additionalRows.map(([label, val]) => (
                  <Text key={label} style={styles.bulletRow}>
                    • <Text style={styles.bulletKey}>{label} :</Text> {val}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* "You May Also Like" Section */}
        {relatedItems.length > 0 && (
          <View style={styles.relatedSection}>
            <Text style={styles.relatedHeading}>You May Also Like</Text>
            {isTablet ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.relatedCarousel}
              >
                {relatedItems.map((item) => renderRelatedCard(item, true))}
              </ScrollView>
            ) : (
              <View style={styles.relatedGrid}>
                {mobileRelatedItems.map((item) => renderRelatedCard(item, false))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {!isTablet ? (
        <SafeAreaView edges={['bottom']} style={styles.stickySafe}>
          <View style={styles.stickyBar}>
            <View style={styles.stickyPriceCol}>
              <Text style={styles.stickyPriceLabel} numberOfLines={1}>
                {product.totalStock > 0 ? 'Total price' : 'Out of stock'}
              </Text>
              <View style={styles.stickyPriceRow}>
                <Text style={styles.stickyFinalPrice}>
                  {formatInr(product.finalPrice)}
                </Text>
                {product.price > product.finalPrice ? (
                  <Text style={styles.stickyMrp}>{formatInr(product.price)}</Text>
                ) : null}
              </View>
            </View>
            <PressableScale
              onPress={() => void handleAddToCart(false)}
              disabled={adding || product.totalStock <= 0}
              haptic="medium"
              style={[
                styles.stickyAddBtn,
                justAdded && styles.stickyAddedBtn,
                (adding || product.totalStock <= 0) && styles.pillDisabled,
              ]}
            >
              <Ionicons
                name={justAdded ? 'checkmark-circle' : 'cart-outline'}
                size={18}
                color={COLORS.textInverse}
              />
              <Text style={styles.stickyAddText}>
                {justAdded ? 'Added' : adding ? 'Adding...' : 'Add to cart'}
              </Text>
            </PressableScale>
          </View>
        </SafeAreaView>
      ) : null}

      {/* Fullscreen Image Zoom Viewer */}
      <Modal
        visible={zoomOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomOpen(false)}
      >
        <View style={styles.zoomBackdrop}>
          <SafeAreaView style={styles.zoomContainer}>
            <View style={styles.zoomTopBar}>
              <Text style={styles.zoomCounter}>
                {activeImgIdx + 1} / {images.length}
              </Text>
              <TouchableOpacity
                onPress={() => setZoomOpen(false)}
                style={styles.zoomCloseBtn}
                accessibilityLabel="Close image viewer"
              >
                <Ionicons name="close" size={24} color={COLORS.textInverse} />
              </TouchableOpacity>
            </View>

            <View style={styles.zoomMainWrap}>
              <ScrollView
                ref={zoomRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={handleZoomScroll}
                onLayout={() => {
                  if (winW > 0) {
                    zoomRef.current?.scrollTo({ x: activeImgIdx * winW, animated: false });
                  }
                }}
                style={styles.zoomPager}
              >
                {images.map((uri, idx) => (
                  <ScrollView
                    key={`${uri}_zoom_slide_${idx}`}
                    style={{ width: winW || 360, flex: 1 }}
                    contentContainerStyle={[styles.zoomSlideInner, { width: winW || 360 }]}
                    maximumZoomScale={3}
                    minimumZoomScale={1}
                    centerContent
                    showsHorizontalScrollIndicator={false}
                    showsVerticalScrollIndicator={false}
                  >
                    <SmartProductImage
                      uri={uri}
                      style={styles.zoomFullImg}
                      resizeMode="contain"
                      fallbackIconSize={52}
                    />
                  </ScrollView>
                ))}
              </ScrollView>
            </View>

            <PageDots
              count={images.length}
              activeIndex={activeImgIdx}
              activeColor={COLORS.brandYellow}
              inactiveColor="rgba(255,255,255,0.35)"
              style={styles.zoomDots}
            />

            {images.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.zoomThumbRow}
              >
                {images.map((uri, idx) => (
                  <PressableScale
                    key={`${uri}_zoom_${idx}`}
                    onPress={() => selectZoomImage(idx)}
                    haptic="selection"
                    scaleTo={0.95}
                    style={[
                      styles.zoomThumbBox,
                      idx === activeImgIdx && styles.thumbBoxActive,
                    ]}
                  >
                    <SmartProductImage uri={uri} style={styles.thumbImg} resizeMode="contain" />
                  </PressableScale>
                ))}
              </ScrollView>
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, fontSize: 13, color: COLORS.textSecondary },
  scrollContent: { paddingBottom: 32 },
  scrollContentStickyPad: { paddingBottom: 92 },
  galleryDots: { marginTop: 8 },

  appHeaderSafe: { backgroundColor: COLORS.charcoalDark },
  appHeaderBar: {
    height: 50,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartIconWrap: {
    position: 'relative',
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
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
  cartBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textPrimary,
    lineHeight: 12,
  },

  heroCard: {
    backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  heroCardTablet: {
    flexDirection: 'row',
    padding: SPACING.lg,
    gap: SPACING.xl,
    alignItems: 'flex-start',
  },

  mobileGalleryPane: {
    backgroundColor: COLORS.surface,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  mobileMainImgWrap: {
    position: 'relative',
  },
  mobileSlide: {
    height: 310,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileMainImg: {
    width: '100%',
    height: '100%',
  },
  horizThumbList: {
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    gap: 8,
  },
  horizThumbBox: {
    width: 58,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    padding: 4,
  },

  tabletGalleryPane: {
    flex: 1.05,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  vertThumbRail: {
    maxWidth: 70,
    maxHeight: 420,
  },
  vertThumbList: {
    gap: 8,
  },
  vertThumbBox: {
    width: 64,
    height: 74,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    padding: 4,
  },
  thumbBoxActive: {
    borderWidth: 2,
    borderColor: COLORS.brandAmber,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  tabletMainImgBox: {
    flex: 1,
    height: 410,
    borderRadius: RADIUS.md,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#F0F1F3',
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabletMainImg: {
    width: '100%',
    height: '100%',
  },
  zoomFab: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  mobileSummaryPane: {
    padding: SPACING.lg,
  },
  tabletSummaryPane: {
    flex: 1,
  },
  brandKicker: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.warningAmber,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  productTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 26,
    marginTop: 3,
  },
  productTitleTablet: {
    fontSize: 23,
    lineHeight: 29,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  reviewLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  stockPill: {
    marginLeft: 'auto',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  stockPillEmpty: {
    backgroundColor: '#FEE2E2',
  },
  stockText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.successGreen,
  },
  stockTextEmpty: {
    color: COLORS.dangerRed,
  },
  priceHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F2F4',
  },
  priceBig: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  priceMrp: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  discountGreen: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.successGreen,
  },
  dealOfDayPill: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  dealOfDayText: {
    color: COLORS.textInverse,
    fontSize: 11,
    fontWeight: '800',
  },
  attrInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  attrLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    minWidth: 74,
  },
  attrValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  selectorGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
  },
  sizeGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizeChip: {
    minWidth: 46,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  sizeChipActive: {
    borderColor: COLORS.brandAmber,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
  },
  sizeChipDisabled: {
    opacity: 0.4,
    backgroundColor: COLORS.surfaceMuted,
  },
  sizeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sizeTextActive: {
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sizeTextDisabled: {
    textDecorationLine: 'line-through',
  },
  sizeStockHint: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.successGreen,
    marginTop: 2,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  qtyBtn: {
    width: 36,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  qtyBtnDisabled: {
    opacity: 0.4,
  },
  qtyValue: {
    minWidth: 38,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  quickHighlights: {
    marginTop: 4,
    marginBottom: 14,
    gap: 2,
  },
  returnPolicyNote: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  actionPill: {
    height: 46,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  addToCartPill: {
    backgroundColor: '#FFA000',
  },
  buyNowPill: {
    backgroundColor: '#F97316',
  },
  pillDisabled: {
    opacity: 0.45,
  },
  actionPillText: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  assuranceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F2F4',
    gap: 6,
  },
  assuranceCell: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  assuranceIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assuranceText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 13,
  },

  tabsSection: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  tabHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: '#FAFAFA',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: COLORS.brandAmber,
    backgroundColor: COLORS.surface,
  },
  tabBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  tabBtnTextActive: {
    color: '#D97706',
    fontWeight: '800',
  },
  tabBodyCard: {
    padding: SPACING.lg,
  },
  tabSectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  bulletList: {
    gap: 7,
  },
  bulletRow: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  bulletKey: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  aboutBlock: {
    gap: 10,
  },
  descText: {
    fontSize: 13.5,
    lineHeight: 21,
    color: COLORS.textSecondary,
  },
  reviewsHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 8,
  },
  reviewBox: {
    padding: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reviewStars: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.warningAmber,
  },
  reviewBody: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginTop: 3,
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  dbNote: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 4,
  },

  relatedSection: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.lg,
  },
  relatedHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 14,
  },
  relatedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  relatedCarousel: {
    gap: 12,
    paddingRight: 4,
  },
  relatedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    position: 'relative',
  },
  relatedCardMobile: {
    width: '48.4%',
  },
  relatedCardCarousel: {
    width: 184,
  },
  relatedDiscountTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    zIndex: 2,
    backgroundColor: COLORS.dealRedBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  relatedDiscountText: {
    color: COLORS.textInverse,
    fontSize: 10.5,
    fontWeight: '800',
  },
  relatedImg: {
    width: '100%',
    height: 150,
    marginBottom: 8,
  },
  relatedTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minHeight: 36,
    lineHeight: 18,
  },
  relatedPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  relatedMrp: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
    marginTop: 1,
  },

  zoomBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.94)',
  },
  zoomContainer: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  zoomTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  zoomCounter: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
  zoomCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomMainWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomPager: {
    flex: 1,
    width: '100%',
  },
  zoomSlideInner: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomFullImg: {
    width: '100%',
    height: '100%',
  },
  zoomDots: {
    marginBottom: 10,
  },
  zoomThumbRow: {
    paddingHorizontal: SPACING.md,
    gap: 10,
    alignItems: 'center',
  },
  zoomThumbBox: {
    width: 56,
    height: 62,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stickySafe: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 10,
  },
  stickyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  stickyPriceCol: {
    flex: 1,
  },
  stickyPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  stickyPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  stickyFinalPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  stickyMrp: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  stickyAddBtn: {
    minHeight: 44,
    minWidth: 148,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FFA000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stickyAddedBtn: {
    backgroundColor: COLORS.successGreen,
  },
  stickyAddText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
});
