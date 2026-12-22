import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { cartApi, customerApi } from '../../api/endpoints';
import { AddressIncompleteModal } from '../../components/common/AddressIncompleteModal';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { DeliveryAddress } from '../../types/api.types';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

function isAddressComplete(addr: DeliveryAddress | null): boolean {
  if (!addr) return false;
  return Boolean(
    addr.houseNo?.trim() &&
      addr.city?.trim() &&
      addr.pincode?.trim() &&
      addr.name?.trim()
  );
}

export const CartScreen: React.FC<{
  onRequireAuth: () => void;
  onPressProduct: (categoryId: string) => void;
  onManageAddresses: () => void;
  onProceedCheckout: () => void;
}> = ({ onRequireAuth, onPressProduct, onManageAddresses, onProceedCheckout }) => {
  const { user } = useAuth();
  const { cart, refreshing, refreshCart, setCartState } = useCart();
  const { isTablet } = useResponsiveLayout();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [address, setAddress] = useState<DeliveryAddress | null>(null);
  const [checkingAddress, setCheckingAddress] = useState(false);
  const [showIncompletePrompt, setShowIncompletePrompt] = useState(false);

  const loadAddress = useCallback(async () => {
    if (!user || user.role !== 'customer') return;
    try {
      const prof = await customerApi.getProfile();
      setAddress(prof.defaultAddress);
      if (isAddressComplete(prof.defaultAddress)) {
        setShowIncompletePrompt(false);
      }
    } catch {
      // Keep previous address on transient fetch failure rather than false-triggering incomplete modal
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadAddress();
    }, [loadAddress])
  );

  if (!user || user.role !== 'customer') {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="cart-outline" size={50} color={COLORS.charcoalMid} />
        <Text style={styles.emptyTitle}>Sign in to view your shopping cart</Text>
        <TouchableOpacity onPress={onRequireAuth} style={styles.ctaBtn}>
          <Text style={styles.ctaText}>Customer Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleIncrement = async (cartId: number) => {
    setBusyId(cartId);
    try {
      const next = await cartApi.incrementItem(cartId);
      setCartState(next);
    } catch (err) {
      showAlert('Cannot Increment', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const doRemove = async (cartId: number) => {
    setBusyId(cartId);
    try {
      const next = await cartApi.removeItem(cartId);
      setCartState(next);
    } catch (err) {
      showAlert('Remove Failed', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = (cartId: number, productTitle?: string) => {
    showAlert(
      'Remove Item',
      productTitle
        ? `Remove "${productTitle}" from your shopping cart?`
        : 'Remove this item from your shopping cart?',
      [
        { text: 'Keep', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => void doRemove(cartId) },
      ]
    );
  };

  const handleProceedClick = async () => {
    if (!cart.items.length || checkingAddress) return;
    if (isAddressComplete(address)) {
      onProceedCheckout();
      return;
    }

    setCheckingAddress(true);
    try {
      const prof = await customerApi.getProfile();
      setAddress(prof.defaultAddress);
      if (isAddressComplete(prof.defaultAddress)) {
        setShowIncompletePrompt(false);
        onProceedCheckout();
        return;
      }
      setShowIncompletePrompt(true);
    } catch (err) {
      showAlert('Unable to Verify Address', (err as Error).message);
    } finally {
      setCheckingAddress(false);
    }
  };

  const totalUnits = cart.items.reduce((acc, it) => acc + (it.quantity || 1), 0);
  const addressSummary = address
    ? `${address.name ? `${address.name}, ` : ''}${address.houseNo || ''} ${address.city || ''} ${address.pincode || ''}`.trim()
    : 'No default delivery address added yet';

  const checkoutSummaryCard = (
    <View style={[styles.checkoutPanel, isTablet && styles.checkoutPanelTablet]}>
      <Text style={styles.checkoutTitle}>Checkout</Text>

      <LinearGradient
        colors={[COLORS.goldGradientTop, COLORS.goldGradientBottom]}
        style={styles.deliverGoldBox}
      >
        <View style={styles.deliverRow}>
          <Ionicons name="location-sharp" size={16} color="#DC2626" />
          <Text style={styles.deliverText} numberOfLines={2}>
            Deliver To : {addressSummary}
          </Text>
        </View>
        <TouchableOpacity
          onPress={onManageAddresses}
          style={styles.changeAddrBtn}
          activeOpacity={0.85}
        >
          <Text style={styles.changeAddrText}>Change or Add</Text>
        </TouchableOpacity>
      </LinearGradient>

      <Text style={styles.shippingHeading}>Shipping</Text>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Items</Text>
        <Text style={styles.summaryVal}>{totalUnits}</Text>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Delivery</Text>
        <Text style={styles.summaryVal}>Standard Dispatch</Text>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>Delivery Charges</Text>
        <Text style={styles.summaryFree}>Calculated at Checkout</Text>
      </View>

      <View style={styles.orderTotalRow}>
        <Text style={styles.orderTotalLabel}>Order Total</Text>
        <Text style={styles.orderTotalVal}>{formatInr(cart.grandTotal)}</Text>
      </View>

      <TouchableOpacity
        disabled={!cart.items.length || checkingAddress}
        onPress={() => void handleProceedClick()}
        style={[styles.proceedBtn, (!cart.items.length || checkingAddress) && styles.disabledBtn]}
        activeOpacity={0.86}
      >
        <Text style={styles.proceedText}>
          {checkingAddress ? 'CHECKING ADDRESS...' : 'PROCEED TO BUY'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const itemsListCard = (
    <View style={[styles.itemsPanel, isTablet && styles.itemsPanelTablet]}>
      <View style={styles.itemsHeaderRow}>
        <Text style={styles.itemsHeading}>Shopping Bag ({cart.items.length})</Text>
        <TouchableOpacity onPress={() => void refreshCart()} disabled={refreshing}>
          <Text style={styles.refreshLink}>{refreshing ? 'Refreshing...' : 'Refresh'}</Text>
        </TouchableOpacity>
      </View>

      {cart.items.length === 0 ? (
        <View style={styles.emptyInner}>
          <Ionicons name="bag-handle-outline" size={44} color={COLORS.textSecondary} />
          <Text style={styles.emptyTitle}>Your Philowins cart is empty</Text>
        </View>
      ) : (
        cart.items.map((item, idx) => (
          <View
            key={item.cartId}
            style={[
              styles.cartItemRow,
              idx === cart.items.length - 1 && styles.cartItemLast,
            ]}
          >
            <TouchableOpacity onPress={() => onPressProduct(item.categoryId)}>
              <SmartProductImage uri={item.imageUrl} style={styles.thumb} resizeMode="contain" />
            </TouchableOpacity>
            <View style={styles.info}>
              <TouchableOpacity onPress={() => onPressProduct(item.categoryId)}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.productTitle || item.categoryId}
                </Text>
              </TouchableOpacity>
              <Text style={styles.metaLine}>Size : {item.size || 'STD'}</Text>
              {Boolean(item.color) && (
                <Text style={styles.metaLine}>Color : {item.color}</Text>
              )}
              <Text style={styles.metaLine}>Qty : {item.quantity}</Text>
              <Text style={styles.price}>{formatInr(item.totalPrice)}</Text>

              <View style={styles.actions}>
                <TouchableOpacity
                  onPress={() => void handleIncrement(item.cartId)}
                  disabled={busyId === item.cartId}
                  style={styles.qtyAddBtn}
                >
                  {busyId === item.cartId ? (
                    <ActivityIndicator size="small" color={COLORS.charcoalDark} />
                  ) : (
                    <Text style={styles.qtyAddText}>+ 1 Qty</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleRemove(item.cartId, item.productTitle)}
                  disabled={busyId === item.cartId}
                  style={styles.deleteLinkBtn}
                >
                  <Text style={styles.deleteLinkText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))
      )}
    </View>
  );

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollWrap}>
        {isTablet ? (
          <View style={styles.tabletSplit}>
            {itemsListCard}
            {checkoutSummaryCard}
          </View>
        ) : (
          <View style={styles.mobileStack}>
            {itemsListCard}
            {checkoutSummaryCard}
          </View>
        )}
      </ScrollView>

      <AddressIncompleteModal
        visible={showIncompletePrompt}
        onDismiss={() => setShowIncompletePrompt(false)}
        onConfirm={() => {
          setShowIncompletePrompt(false);
          onManageAddresses();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scrollWrap: { padding: SPACING.md, paddingBottom: 32 },
  tabletSplit: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  mobileStack: { gap: 12 },

  itemsPanel: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  itemsPanelTablet: {
    flex: 1.5,
  },
  itemsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  itemsHeading: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  refreshLink: { fontSize: 12.5, fontWeight: '700', color: '#2563EB' },

  cartItemRow: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F2F4',
  },
  cartItemLast: { borderBottomWidth: 0 },
  thumb: { width: 88, height: 104, borderRadius: 8 },
  info: { flex: 1 },
  title: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
  metaLine: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 1 },
  price: { fontSize: 16, fontWeight: '900', color: COLORS.textPrimary, marginTop: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  qtyAddBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyAddText: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  deleteLinkBtn: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  deleteLinkText: { fontSize: 12.5, fontWeight: '700', color: COLORS.dealRed },

  checkoutPanel: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  checkoutPanelTablet: {
    width: 330,
  },
  checkoutTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 10 },
  deliverGoldBox: {
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    gap: 10,
    marginBottom: 14,
  },
  deliverRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  deliverText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: COLORS.textPrimary, lineHeight: 17 },
  changeAddrBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    backgroundColor: '#F97316',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    justifyContent: 'center',
  },
  changeAddrText: { color: COLORS.textInverse, fontSize: 12, fontWeight: '800' },

  shippingHeading: { fontSize: 14, fontWeight: '700', color: '#EA580C', marginBottom: 8 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  summaryLabel: { fontSize: 13, color: COLORS.textSecondary },
  summaryVal: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  summaryFree: { fontSize: 12, fontWeight: '700', color: COLORS.successGreen },
  orderTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  orderTotalLabel: { fontSize: 14.5, fontWeight: '800', color: '#EA580C' },
  orderTotalVal: { fontSize: 18, fontWeight: '900', color: COLORS.textPrimary },

  proceedBtn: {
    marginTop: 14,
    backgroundColor: '#F59E0B',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.45 },
  proceedText: { color: COLORS.textInverse, fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },

  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36, gap: 12 },
  emptyInner: { alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  ctaBtn: { backgroundColor: COLORS.brandAmber, paddingHorizontal: 22, paddingVertical: 12, borderRadius: RADIUS.pill },
  ctaText: { fontWeight: '800', color: COLORS.textPrimary },
});
