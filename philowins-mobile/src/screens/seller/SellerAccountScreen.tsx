import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';

export const SellerAccountScreen: React.FC = () => {
  const { user, signOut } = useAuth();

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Seller Profile</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Ionicons name="storefront" size={44} color={COLORS.navyDark} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.userName || 'Philowins Seller'}</Text>
            <Text style={styles.info}>{user?.email}</Text>
            <Text style={styles.info}>Mobile: {user?.mobile}</Text>
          </View>
        </View>

        <TouchableOpacity onPress={() => void signOut()} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign Out from Seller Portal</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.navyDark, padding: SPACING.md },
  headerTitle: { color: COLORS.textInverse, fontSize: 17, fontWeight: '800' },
  content: { padding: SPACING.md, gap: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  name: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  info: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  logoutBtn: {
    backgroundColor: '#FEE2E2',
    paddingVertical: 13,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.dangerRed, fontWeight: '800', fontSize: 14 },
});
