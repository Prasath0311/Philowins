import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { customerApi, ordersApi } from '../../api/endpoints';
import { useCart } from '../../context/CartContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { DeliveryAddress } from '../../types/api.types';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

export const CheckoutScreen: React.FC<{
  onManageAddresses: () => void;
  onOrderSuccess: (orderId: string) => void;
}> = ({ onManageAddresses, onOrderSuccess }) => {
  const { cart, refreshCart } = useCart();
  const [address, setAddress] = useState<DeliveryAddress | null>(null);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'UPI' | 'UPI_CREDIT_CARD'>('cash');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const prof = await customerApi.getProfile();
        setAddress(prof.defaultAddress);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handlePlaceOrder = async () => {
    if (!address) {
      showAlert('Address Required', 'Please add a default delivery address first.');
      onManageAddresses();
      return;
    }
    setSubmitting(true);
    try {
      const checkoutRes = await ordersApi.checkout(paymentMode);
      await ordersApi.confirmPayment(checkoutRes.orderId, {
        paymentMode,
        message: paymentMode === 'cash' ? 'COD Confirmed' : 'Payment Confirmed',
      });
      await refreshCart();
      showAlert('Order Placed', `Order ${checkoutRes.orderId} confirmed!`);
      onOrderSuccess(checkoutRes.orderId);
    } catch (err) {
      showAlert('Checkout Failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.navyDark} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <TouchableOpacity onPress={onManageAddresses}>
            <Text style={styles.link}>Change / Add</Text>
          </TouchableOpacity>
        </View>
        {address ? (
          <>
            <Text style={styles.bold}>{address.name}</Text>
            <Text style={styles.text}>
              {address.houseNo}, {address.street}, {address.city}, {address.state} - {address.pincode}
            </Text>
            <Text style={styles.text}>Phone: {address.phone1}</Text>
          </>
        ) : (
          <Text style={styles.warn}>No default address set. Tap "Change / Add" to add one.</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Payment Method</Text>
        {(
          [
            { id: 'cash', label: 'Cash on Delivery (COD)' },
            { id: 'UPI', label: 'UPI Payment' },
            { id: 'UPI_CREDIT_CARD', label: 'Card / UPI Credit' },
          ] as const
        ).map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => setPaymentMode(m.id)}
            style={[styles.modeRow, paymentMode === m.id && styles.modeRowActive]}
          >
            <Text style={styles.modeText}>{m.label}</Text>
            <Text style={styles.radio}>{paymentMode === m.id ? '●' : '○'}</Text>
          </TouchableOpacity>
        ))}
        {paymentMode !== 'cash' && (
          <Text style={styles.note}>
            Online payment runs via configured dev adapter until merchant gateway credentials (MI-02) are added.
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Order Summary ({cart.items.length} items)</Text>
        {cart.items.map((item) => (
          <View key={item.cartId} style={styles.itemRow}>
            <Text style={styles.text} numberOfLines={1}>
              {item.quantity}x {item.productTitle} ({item.size})
            </Text>
            <Text style={styles.bold}>{formatInr(item.totalPrice)}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Order Total</Text>
          <Text style={styles.totalVal}>{formatInr(cart.grandTotal)}</Text>
        </View>
      </View>

      <TouchableOpacity
        disabled={submitting || !cart.items.length || !address}
        onPress={() => void handlePlaceOrder()}
        style={[
          styles.placeBtn,
          (submitting || !cart.items.length || !address) && styles.disabledBtn,
        ]}
      >
        <Text style={styles.placeBtnText}>
          {submitting ? 'Confirming Order...' : `Place Order (${formatInr(cart.grandTotal)})`}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: SPACING.md, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  link: { fontSize: 12.5, fontWeight: '700', color: '#1D4ED8' },
  bold: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  text: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2, flex: 1 },
  warn: { fontSize: 13, color: COLORS.dangerRed, fontWeight: '600' },
  modeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    marginTop: 8,
  },
  modeRowActive: { borderColor: COLORS.amberCtaBorder, backgroundColor: '#FEF3C7' },
  modeText: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  radio: { fontSize: 15, fontWeight: '900', color: COLORS.navyDark },
  note: { fontSize: 11, color: COLORS.textSecondary, marginTop: 8, fontStyle: 'italic' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 8 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 12,
    paddingTop: 10,
  },
  totalLabel: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  totalVal: { fontSize: 18, fontWeight: '900', color: COLORS.dealRed },
  placeBtn: {
    backgroundColor: COLORS.amberCta,
    borderRadius: RADIUS.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.45 },
  placeBtnText: { fontSize: 15, fontWeight: '900', color: COLORS.navyDark },
});
