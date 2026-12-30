import React, { useCallback, useRef, useState } from 'react';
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
import { customerApi, ordersApi } from '../../api/endpoints';
import { AddressIncompleteModal } from '../../components/common/AddressIncompleteModal';
import { PhilowinsBrand } from '../../components/common/PhilowinsBrand';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { DeliveryAddress } from '../../types/api.types';
import { StepProgress } from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';

type PaymentMethod = 'cash' | 'UPI' | 'UPI_CREDIT_CARD';

function isAddressComplete(addr: DeliveryAddress | null): boolean {
  if (!addr) return false;
  return Boolean(
    addr.houseNo?.trim() &&
      addr.city?.trim() &&
      addr.pincode?.trim() &&
      addr.name?.trim()
  );
}

export const CheckoutScreen: React.FC<{
  onManageAddresses: () => void;
  onOrderSuccess: (orderId: string) => void;
}> = ({ onManageAddresses, onOrderSuccess }) => {
  const { user } = useAuth();
  const { cart, refreshCart } = useCart();
  const { isTablet } = useResponsiveLayout();
  const [address, setAddress] = useState<DeliveryAddress | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMethod>('cash');
  const [showOrderBreakdown, setShowOrderBreakdown] = useState(false);
  const submitLock = useRef(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadCheckoutProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const prof = await customerApi.getProfile();
      setAddress(prof.defaultAddress);
      setProfileLoaded(true);
      return prof.defaultAddress;
    } catch (err) {
      setLoadError((err as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setLoading(true);
        setLoadError(null);
        try {
          const prof = await customerApi.getProfile();
          if (active) {
            setAddress(prof.defaultAddress);
            setProfileLoaded(true);
          }
        } catch (err) {
          if (active) setLoadError((err as Error).message);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const handlePlaceOrder = async (chosenMode?: PaymentMethod) => {
    if (submitLock.current || submitting) return;
    submitLock.current = true;
    let createdOrderId: string | null = null;
    try {
      const modeToUse = chosenMode ?? paymentMode;
      if (!isAddressComplete(address)) {
        const freshAddr = await loadCheckoutProfile();
        if (!isAddressComplete(freshAddr)) {
          onManageAddresses();
          return;
        }
      }
      setSubmitting(true);
      const checkoutRes = await ordersApi.checkout(modeToUse);
      createdOrderId = checkoutRes.orderId;
      await ordersApi.confirmPayment(checkoutRes.orderId, {
        paymentMode: modeToUse,
        message: modeToUse === 'cash' ? 'COD Confirmed' : 'Payment Confirmed',
      });
      await refreshCart();
      showAlert(
        'Order Placed',
        modeToUse === 'cash'
          ? `Cash on Delivery (COD) order ${checkoutRes.orderId} confirmed!`
          : `Order ${checkoutRes.orderId} confirmed!`
      );
      onOrderSuccess(checkoutRes.orderId);
    } catch (err) {
      if (createdOrderId) {
        const finalizedOrderId = createdOrderId;
        await refreshCart().catch(() => undefined);
        showAlert(
          'Payment Confirmation Pending',
          `Order ${finalizedOrderId} was created, but payment confirmation reported an issue: ${(err as Error).message}. Please review My Orders before retrying.`,
          [{ text: 'View Orders', onPress: () => onOrderSuccess(finalizedOrderId) }]
        );
      } else {
        showAlert('Checkout Failed', (err as Error).message);
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4C1D95" />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.errorCenter}>
        <Ionicons name="cloud-offline-outline" size={44} color="#DC2626" />
        <Text style={styles.errorTitle}>Could not load delivery address</Text>
        <Text style={styles.errorText}>{loadError}</Text>
        <TouchableOpacity onPress={() => void loadCheckoutProfile()} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const addressMissing = profileLoaded && !isAddressComplete(address);

  const summarySidebar = (
    <LinearGradient
      colors={['#4C1D95', '#5B21B6', '#3B0764']}
      style={[styles.studioPane, isTablet && styles.studioPaneTablet]}
    >
      <View style={styles.studioTop}>
        <PhilowinsBrand compact />
        <Text style={styles.studioName}>PHILOWINS FASHION STUDIO</Text>

        <TouchableOpacity
          onPress={() => setShowOrderBreakdown((prev) => !prev)}
          style={styles.amountPill}
          activeOpacity={0.85}
        >
          <Text style={styles.amountPillText}>{formatInr(cart.grandTotal)}</Text>
          <Ionicons
            name={showOrderBreakdown ? 'chevron-up' : 'chevron-down'}
            size={16}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        {showOrderBreakdown && (
          <View style={styles.breakdownCard}>
            {cart.items.map((item) => (
              <View key={item.cartId} style={styles.breakdownRow}>
                <Text style={styles.breakdownItem} numberOfLines={1}>
                  {item.quantity}x {item.productTitle} ({item.size})
                </Text>
                <Text style={styles.breakdownPrice}>{formatInr(item.totalPrice)}</Text>
              </View>
            ))}
            {address && (
              <Text style={styles.breakdownAddr} numberOfLines={2}>
                Ship to: {address.name}, {address.city} - {address.pincode}
              </Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.offersStrip}>
        <Text style={styles.offersTitle}>Checkout Highlights</Text>
        <View style={styles.offerPill}>
          <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
          <Text style={styles.offerText}>
            Cash on Delivery & UPI options ready for {cart.items.length} item(s)
          </Text>
        </View>
      </View>

      <Text style={styles.securedBy}>Secured by Philowins Checkout</Text>
    </LinearGradient>
  );

  const paymentOptionsPane = (
    <View style={[styles.optionsPane, isTablet && styles.optionsPaneTablet]}>
      <View style={styles.optionsHeader}>
        <Text style={styles.optionsHeading} numberOfLines={1}>
          Payment Options for {user?.mobile ? `+91 ${user.mobile}` : 'Customer'}
        </Text>
        <TouchableOpacity onPress={onManageAddresses}>
          <Text style={styles.changeLink}>Change Address</Text>
        </TouchableOpacity>
      </View>

      {address && (
        <View style={styles.addressBanner}>
          <Ionicons name="location-outline" size={16} color="#4C1D95" />
          <Text style={styles.addressBannerText} numberOfLines={2}>
            {address.name} · {address.houseNo}, {address.city}, {address.state} - {address.pincode}
          </Text>
        </View>
      )}

      <Text style={styles.sectionSubLabel}>Quick Pay Favourites</Text>
      <View style={styles.favRow}>
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => {
            setPaymentMode('cash');
            void handlePlaceOrder('cash');
          }}
          disabled={submitting || !cart.items.length || addressMissing}
          style={styles.favCardWrap}
        >
          <LinearGradient colors={['#5B21B6', '#312E81']} style={styles.favCard}>
            <Text style={styles.favBrand}>Cash on Delivery</Text>
            <Text style={styles.favSub}>PAY AT DOORSTEP</Text>
            <View style={styles.favPayBtn}>
              <Text style={styles.favPayBtnText}>Pay Now →</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => setPaymentMode('UPI')}
          style={styles.favCardWrap}
        >
          <LinearGradient colors={['#DC2626', '#991B1B']} style={styles.favCard}>
            <Text style={styles.favBrand}>UPI / QR Pay</Text>
            <Text style={styles.favSub}>GPAY · PHONEPE · PAYTM</Text>
            <View style={styles.favPayBtn}>
              <Text style={styles.favPayBtnText}>
                {paymentMode === 'UPI' ? 'Selected ✓' : 'Select →'}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {paymentMode !== 'cash' && (
        <View style={styles.upiNoticeCard}>
          <Ionicons name="qr-code-outline" size={34} color="#4C1D95" />
          <View style={{ flex: 1 }}>
            <Text style={styles.upiNoticeTitle}>
              {paymentMode === 'UPI' ? 'UPI Checkout Selected' : 'Card / Credit Checkout Selected'}
            </Text>
            <Text style={styles.upiNoticeText}>
              Executes via the configured dev payment adapter until merchant gateway credentials (`MI-02`) are connected.
            </Text>
          </View>
        </View>
      )}

      <Text style={styles.sectionSubLabel}>Other Payment Options</Text>
      <View style={styles.otherListCard}>
        {(
          [
            {
              id: 'cash',
              icon: 'cash-outline',
              title: 'Cash on Delivery (COD)',
              badge: 'Direct SQL',
            },
            {
              id: 'UPI',
              icon: 'qr-code-outline',
              title: 'UPI Apps / QR Code',
              badge: 'Instant',
            },
            {
              id: 'UPI_CREDIT_CARD',
              icon: 'card-outline',
              title: 'Card (Visa · Mastercard · RuPay)',
              badge: 'Adapter',
            },
          ] as const
        ).map((opt, idx) => {
          const active = paymentMode === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => setPaymentMode(opt.id)}
              style={[
                styles.optionRow,
                idx === 2 && styles.optionRowLast,
                active && styles.optionRowActive,
              ]}
              activeOpacity={0.8}
            >
              <Ionicons name={opt.icon} size={20} color={active ? '#4C1D95' : '#4B5563'} />
              <Text style={[styles.optionTitle, active && styles.optionTitleActive]}>
                {opt.title}
              </Text>
              <View style={styles.optionBadge}>
                <Text style={styles.optionBadgeText}>{opt.badge}</Text>
              </View>
              <Ionicons
                name={active ? 'checkmark-circle' : 'chevron-forward'}
                size={18}
                color={active ? '#4C1D95' : '#9CA3AF'}
              />
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        disabled={submitting || !cart.items.length || addressMissing}
        onPress={() => void handlePlaceOrder()}
        style={[
          styles.confirmCta,
          (submitting || !cart.items.length || addressMissing) && styles.disabledBtn,
        ]}
        activeOpacity={0.86}
      >
        <Text style={styles.confirmCtaText}>
          {submitting
            ? 'Confirming Order...'
            : `Confirm & Pay ${formatInr(cart.grandTotal)}`}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <StepProgress
          steps={['Cart', 'Address', 'Payment', 'Confirm']}
          current={addressMissing ? 1 : 2}
          style={styles.stepper}
        />
        <View style={[styles.sheetCard, isTablet && styles.sheetCardTablet]}>
          {summarySidebar}
          {paymentOptionsPane}
        </View>
      </ScrollView>

      <AddressIncompleteModal
        visible={addressMissing}
        onConfirm={onManageAddresses}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F4F6' },
  stepper: { marginBottom: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: '#F3F4F6',
  },
  errorTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  errorText: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#4C1D95',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  scroll: { padding: SPACING.md, paddingBottom: 32 },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sheetCardTablet: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },

  studioPane: {
    padding: SPACING.lg,
    justifyContent: 'space-between',
    gap: 14,
  },
  studioPaneTablet: {
    width: 310,
  },
  studioTop: {
    alignItems: 'center',
    gap: 10,
  },
  studioName: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  amountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: RADIUS.md,
    paddingHorizontal: 20,
    paddingVertical: 10,
    width: '100%',
  },
  amountPillText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  breakdownCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  breakdownItem: { flex: 1, color: '#EDE9FE', fontSize: 12 },
  breakdownPrice: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  breakdownAddr: {
    color: '#DDD6FE',
    fontSize: 11.5,
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.25)',
  },
  offersStrip: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  offersTitle: { fontSize: 11.5, fontWeight: '800', color: '#4C1D95' },
  offerPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  offerText: { flex: 1, fontSize: 11.5, color: '#374151', fontWeight: '600' },
  securedBy: {
    color: '#DDD6FE',
    fontSize: 11,
    textAlign: 'center',
  },

  optionsPane: {
    padding: SPACING.lg,
    gap: 12,
  },
  optionsPaneTablet: {
    flex: 1,
  },
  optionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  optionsHeading: { flex: 1, fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  changeLink: { fontSize: 12.5, fontWeight: '700', color: '#2563EB' },

  addressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F3FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  addressBannerText: { flex: 1, fontSize: 12, color: '#4B5563', fontWeight: '500' },

  sectionSubLabel: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  favRow: { flexDirection: 'row', gap: 10 },
  favCardWrap: { flex: 1 },
  favCard: {
    borderRadius: 12,
    padding: 14,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  favBrand: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  favSub: { color: 'rgba(255,255,255,0.78)', fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  favPayBtn: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(17,24,39,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  favPayBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  upiNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  upiNoticeTitle: { fontSize: 13, fontWeight: '800', color: '#4C1D95' },
  upiNoticeText: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2, lineHeight: 16 },

  otherListCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F2F4',
    backgroundColor: COLORS.surface,
  },
  optionRowLast: { borderBottomWidth: 0 },
  optionRowActive: { backgroundColor: '#F5F3FF' },
  optionTitle: { flex: 1, fontSize: 13.5, fontWeight: '600', color: COLORS.textPrimary },
  optionTitleActive: { fontWeight: '800', color: '#4C1D95' },
  optionBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  optionBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#4338CA' },

  confirmCta: {
    marginTop: 6,
    backgroundColor: '#4C1D95',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.45 },
  confirmCtaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
