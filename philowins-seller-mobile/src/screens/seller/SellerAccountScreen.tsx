import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sellerApi } from '../../api/endpoints';
import { SellerPortalShell, type SellerRouteKey } from '../../components/seller/SellerPortalShell';
import { useAuth } from '../../context/AuthContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { SellerProfileResponse } from '../../types/api.types';
import { showAlert } from '../../utils/alert';

interface ProfileFieldProps {
  label: string;
  value?: string;
  multiline?: boolean;
  emptyText?: string;
}

const ProfileField: React.FC<ProfileFieldProps> = ({
  label,
  value,
  multiline = false,
  emptyText = 'Not available in restored DB',
}) => {
  const hasValue = Boolean(value && value.trim().length > 0);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.readBox, multiline && styles.readBoxMultiline]}>
        <Text style={[styles.readValue, !hasValue && styles.readEmpty]}>
          {hasValue ? value : emptyText}
        </Text>
      </View>
    </View>
  );
};

export const SellerAccountScreen: React.FC<{
  onNavigateRoute?: (route: SellerRouteKey) => void;
}> = ({ onNavigateRoute }) => {
  const { user, signOut } = useAuth();
  const { width } = useResponsiveLayout();
  const isWide = width >= 880;

  const [profile, setProfile] = useState<SellerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await sellerApi.getProfile();
      setProfile(data);
    } catch {
      // Fall back cleanly to authenticated JWT user fields if request fails
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile(false);
  }, [loadProfile]);

  const displayName = profile?.userName || user?.userName || 'Seller';
  const displayEmail = profile?.email || user?.email || '';
  const displayMobile = profile?.mobile || user?.mobile || '';
  const regDate = profile?.registrationDate || '';
  const initials = displayName.trim().slice(0, 2).toUpperCase() || 'S';

  const handleUnavailablePhotoBanner = (title: string) => {
    showAlert(
      title,
      'Seller profile photo, shop banner, Business Information, and Bank Account tables do not exist in the 4 restored SQL Server databases. Request database approval before adding schema.'
    );
  };

  return (
    <SellerPortalShell
      activeRoute="profile"
      onNavigateRoute={(route) => onNavigateRoute?.(route)}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void loadProfile(true)} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Banner Upload Card matching screenshot 1 */}
        <View style={styles.bannerCard}>
          <TouchableOpacity
            onPress={() => handleUnavailablePhotoBanner('Shop Banner')}
            style={styles.addBannerTile}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={22} color="#1D4ED8" />
            <Text style={styles.addBannerText}>Add</Text>
          </TouchableOpacity>
          <View style={styles.bannerHintCol}>
            <Text style={styles.bannerTitle}>Storefront Cover & Seller Profile</Text>
            <Text style={styles.bannerSub}>
              Account fields load live from AccountforSeller without modifying SQL Server.
            </Text>
          </View>
        </View>

        {loading && !profile ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={COLORS.navyPill} />
            <Text style={styles.loadingText}>Loading seller profile...</Text>
          </View>
        ) : null}

        <View style={[styles.columnsRow, !isWide && styles.columnsStack]}>
          {/* Left Identity Card matching screenshot 1 */}
          <View style={[styles.leftProfileCard, isWide && styles.leftCardWide]}>
            <View style={styles.avatarWrap}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitials}>{initials}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleUnavailablePhotoBanner('Seller Photo')}
                style={styles.avatarEditBadge}
                activeOpacity={0.85}
              >
                <Ionicons name="pencil" size={14} color="#334155" />
              </TouchableOpacity>
            </View>

            <Text style={styles.profileName}>{displayName}</Text>

            {profile?.activeStatus ? (
              <View style={styles.activeBadge}>
                <Text style={styles.activeBadgeTxt}>{profile.activeStatus}</Text>
              </View>
            ) : null}

            <View style={styles.divider} />

            <View style={styles.contactList}>
              <View style={styles.contactRow}>
                <View style={styles.contactIconBox}>
                  <Ionicons name="mail-outline" size={16} color="#1D4ED8" />
                </View>
                <Text style={styles.contactValue} numberOfLines={1}>
                  {displayEmail || '-'}
                </Text>
              </View>

              <View style={styles.contactRow}>
                <View style={styles.contactIconBox}>
                  <Ionicons name="call-outline" size={16} color="#1D4ED8" />
                </View>
                <Text style={styles.contactValue}>{displayMobile || '-'}</Text>
              </View>
            </View>

            <TouchableOpacity onPress={() => void signOut()} style={styles.logoutBtn}>
              <Ionicons name="log-out-outline" size={17} color={COLORS.dangerRed} />
              <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          {/* Right Business Information & Bank Account Information Card matching screenshots 1-3 */}
          <View style={[styles.rightInfoCard, isWide && styles.rightCardWide]}>
            <Text style={styles.sectionHeading}>Business Information</Text>
            <View style={styles.sectionLine} />

            <View style={styles.gridTwo}>
              <ProfileField label="SELLER EMAIL" value={displayEmail} />
              <ProfileField label="BUSINESS NAME" value="" />
              <ProfileField label="BUSINESS TYPE" value="" />
              <ProfileField label="BUSINESS REGISTRATION ADDRESS" value="" multiline />
              <ProfileField label="OFFICE ADDRESS" value="" multiline />
              <ProfileField label="BUSINESS REGISTRATION NUMBER" value="" />
              <ProfileField label="GSTIN" value="" />
              <ProfileField label="BUSINESS PAN" value="" />
              <ProfileField label="YEAR OF ESTABLISHMENT" value="" />
              <ProfileField label="BUSINESS CATEGORY" value="" />
              <ProfileField label="REGISTRATION DATE" value={regDate} />
            </View>

            <Text style={[styles.sectionHeading, { marginTop: 22 }]}>
              Bank Account Information
            </Text>
            <View style={styles.sectionLine} />

            <View style={styles.gridTwo}>
              <ProfileField label="ACCOUNT HOLDER NAME" value="" />
              <ProfileField label="BANK NAME" value="" />
              <ProfileField label="ACCOUNT NUMBER" value="" />
              <ProfileField label="IFSC CODE" value="" />
              <ProfileField label="BRANCH NAME" value="" />
            </View>

            <View style={styles.schemaNotice}>
              <Ionicons name="information-circle-outline" size={18} color="#1D4ED8" />
              <Text style={styles.schemaNoticeText}>
                {profile?.missingTablesNote ||
                  'Business and Bank account tables are not present in the 4 restored SQL Server databases. Only real fields stored in AccountforSeller are populated.'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SellerPortalShell>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    padding: SPACING.md,
    gap: 16,
    paddingBottom: 38,
  },
  bannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  addBannerTile: {
    width: 66,
    height: 66,
    borderRadius: RADIUS.md,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  addBannerText: { fontSize: 12.5, fontWeight: '700', color: '#1D4ED8' },
  bannerHintCol: { flex: 1, gap: 4 },
  bannerTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  bannerSub: { fontSize: 12.5, color: '#64748B' },

  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    padding: 10,
    borderRadius: RADIUS.md,
  },
  loadingText: { fontSize: 12.5, fontWeight: '600', color: '#1D4ED8' },

  columnsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  columnsStack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },

  leftProfileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  leftCardWide: {
    width: 310,
  },
  avatarWrap: {
    position: 'relative',
    marginTop: 6,
  },
  avatarCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#E2E8F0',
  },
  avatarInitials: { fontSize: 34, fontWeight: '900', color: COLORS.brandYellow },
  avatarEditBadge: {
    position: 'absolute',
    right: -4,
    top: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  profileName: { fontSize: 19, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  activeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: '#DCFCE7',
  },
  activeBadgeTxt: { fontSize: 11.5, fontWeight: '800', color: '#166534' },
  divider: {
    width: '100%',
    height: 1,
    borderStyle: 'dashed',
    borderBottomWidth: 1,
    borderColor: '#CBD5E1',
    marginVertical: 6,
  },
  contactList: {
    width: '100%',
    gap: 10,
    paddingVertical: 4,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  contactIconBox: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactValue: { flex: 1, fontSize: 13.5, fontWeight: '600', color: '#1E293B' },
  logoutBtn: {
    marginTop: 10,
    width: '100%',
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FEE2E2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { color: COLORS.dangerRed, fontWeight: '800', fontSize: 13.5 },

  rightInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 22,
    gap: 8,
  },
  rightCardWide: {
    flex: 1,
  },
  sectionHeading: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#1E40AF',
  },
  sectionLine: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginBottom: 10,
  },
  gridTwo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  fieldWrap: {
    width: '47%',
    minWidth: 210,
    flexGrow: 1,
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.4,
  },
  readBox: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  readBoxMultiline: {
    minHeight: 68,
    justifyContent: 'flex-start',
  },
  readValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  readEmpty: {
    color: '#94A3B8',
    fontWeight: '500',
    fontStyle: 'italic',
  },
  schemaNotice: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: RADIUS.md,
    padding: 12,
  },
  schemaNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#1E40AF',
    fontWeight: '600',
    lineHeight: 18,
  },
});
