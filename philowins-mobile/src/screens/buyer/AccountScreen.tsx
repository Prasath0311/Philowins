import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';

export const AccountScreen: React.FC<{
  onOpenAuth: () => void;
  onOpenAddresses: () => void;
  onOpenOrders: () => void;
}> = ({ onOpenAuth, onOpenAddresses, onOpenOrders }) => {
  const { user, signOut } = useAuth();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <View style={styles.profileCard}>
        <Ionicons name="person-circle" size={52} color={COLORS.navyDark} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {user ? user.userName || user.email || user.mobile : 'Guest Shopper'}
          </Text>
          <Text style={styles.sub}>
            {user ? `Signed in (${user.role.toUpperCase()}) · ${user.mobile}` : 'Sign in for cart, orders & seller portal'}
          </Text>
        </View>
      </View>

      {!user ? (
        <TouchableOpacity onPress={onOpenAuth} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Sign In / Create Account</Text>
        </TouchableOpacity>
      ) : (
        <>
          <TouchableOpacity onPress={onOpenOrders} style={styles.menuRow}>
            <Ionicons name="receipt-outline" size={20} color={COLORS.navyDark} />
            <Text style={styles.menuText}>Your Orders</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity onPress={onOpenAddresses} style={styles.menuRow}>
            <Ionicons name="location-outline" size={20} color={COLORS.navyDark} />
            <Text style={styles.menuText}>Delivery Addresses</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <TouchableOpacity onPress={() => void signOut()} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </>
      )}

      {/* Compact mobile info replacing desktop multi-column web footer */}
      <View style={styles.policyCard}>
        <Text style={styles.policyHeader}>Philowins Customer Policy & Help</Text>
        <Text style={styles.policyLine}>· Returns & Exchanges · Privacy Policy · Conditions of Use</Text>
        <Text style={styles.policyLine}>· Help Desk & 24/7 Support</Text>
        <Text style={styles.policyNote}>
          Super Admin and Wishlist are excluded because no supporting tables/SPs exist in the existing SQL Server databases.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, gap: 12 },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  sub: { fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 },
  primaryBtn: {
    backgroundColor: COLORS.amberCta,
    borderRadius: RADIUS.pill,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: COLORS.navyDark },
  menuRow: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  menuText: { flex: 1, fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  logoutBtn: {
    marginTop: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: RADIUS.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.dangerRed, fontWeight: '800', fontSize: 14 },
  policyCard: {
    marginTop: 8,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  policyHeader: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
  policyLine: { fontSize: 12, color: COLORS.textSecondary },
  policyNote: { fontSize: 11, color: COLORS.textSecondary, marginTop: 6, fontStyle: 'italic' },
});
