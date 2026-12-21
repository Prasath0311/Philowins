import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cartApi } from '../../api/endpoints';
import { SmartProductImage } from '../../components/common/SmartProductImage';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

export const CartScreen: React.FC<{
  onRequireAuth: () => void;
  onPressProduct: (categoryId: string) => void;
  onProceedCheckout: () => void;
}> = ({ onRequireAuth, onPressProduct, onProceedCheckout }) => {
  const { user } = useAuth();
  const { cart, refreshing, refreshCart, setCartState } = useCart();
  const [busyId, setBusyId] = useState<number | null>(null);

  if (!user || user.role !== 'customer') {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="cart-outline" size={48} color={COLORS.navySub} />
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

  const handleRemove = async (cartId: number) => {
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

  return (
    <View style={styles.root}>
      <View style={styles.summaryBar}>
        <View>
          <Text style={styles.subLabel}>Cart Subtotal ({cart.items.length} items)</Text>
          <Text style={styles.totalAmount}>{formatInr(cart.grandTotal)}</Text>
        </View>
        <TouchableOpacity
          disabled={!cart.items.length}
          onPress={onProceedCheckout}
          style={[styles.checkoutBtn, !cart.items.length && styles.disabledBtn]}
        >
          <Text style={styles.checkoutText}>Proceed to Buy</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={cart.items}
        keyExtractor={(item) => String(item.cartId)}
        refreshing={refreshing}
        onRefresh={() => void refreshCart()}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="bag-handle-outline" size={46} color={COLORS.textSecondary} />
            <Text style={styles.emptyTitle}>Your Philowins cart is empty</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <TouchableOpacity onPress={() => onPressProduct(item.categoryId)}>
              <SmartProductImage uri={item.imageUrl} style={styles.thumb} resizeMode="contain" />
            </TouchableOpacity>
            <View style={styles.info}>
              <TouchableOpacity onPress={() => onPressProduct(item.categoryId)}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.productTitle || item.categoryId}
                </Text>
              </TouchableOpacity>
              <Text style={styles.meta}>
                Size: {item.size || 'STD'} {item.color ? `· ${item.color}` : ''}
              </Text>
              <Text style={styles.price}>{formatInr(item.totalPrice)} (Qty: {item.quantity})</Text>

              <View style={styles.actions}>
                <TouchableOpacity
                  onPress={() => void handleIncrement(item.cartId)}
                  disabled={busyId === item.cartId}
                  style={styles.smallBtn}
                >
                  {busyId === item.cartId ? (
                    <ActivityIndicator size="small" color={COLORS.navyDark} />
                  ) : (
                    <Text style={styles.smallBtnText}>+ 1 Qty</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => void handleRemove(item.cartId)}
                  disabled={busyId === item.cartId}
                  style={[styles.smallBtn, styles.removeBtn]}
                >
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  summaryBar: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subLabel: { fontSize: 12, color: COLORS.textSecondary },
  totalAmount: { fontSize: 20, fontWeight: '900', color: COLORS.textPrimary },
  checkoutBtn: {
    backgroundColor: COLORS.yellowCart,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  disabledBtn: { opacity: 0.45 },
  checkoutText: { fontSize: 14, fontWeight: '800', color: COLORS.navyDark },
  list: { padding: SPACING.md, gap: 10 },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  thumb: { width: 88, height: 98, backgroundColor: COLORS.surfaceMuted, borderRadius: 6 },
  info: { flex: 1 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  price: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.navyDark },
  removeBtn: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  removeBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.dangerRed },
  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 36, gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
  ctaBtn: { backgroundColor: COLORS.amberCta, paddingHorizontal: 22, paddingVertical: 12, borderRadius: RADIUS.pill },
  ctaText: { fontWeight: '800', color: COLORS.navyDark },
});
