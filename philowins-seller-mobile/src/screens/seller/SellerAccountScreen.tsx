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
import { SellerAvatar } from '../../components/seller/SellerAvatar';
import { SellerPortalShell, type SellerRouteKey } from '../../components/seller/SellerPortalShell';
import { useAuth } from '../../context/AuthContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { SellerProfileResponse } from '../../types/api.types';
import { StatusChip, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import { pickAndUploadSellerPhoto } from '../../utils/sellerPhotoUpload';
import {
  approvalStatusTone,
  formatBusinessDate,
  maskAccountNumber,
} from '../../utils/sellerBusinessFormat';

interface ProfileFieldProps {
  label: string;
  value?: string | null;
  multiline?: boolean;
  emptyText?: string;
  trailing?: React.ReactNode;
}

const ProfileField: React.FC<ProfileFieldProps> = ({
  label,
  value,
  multiline = false,
  emptyText = 'Not provided',
  trailing,
}) => {
  const hasValue = Boolean(value && value.trim().length > 0);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.readBox, multiline && styles.readBoxMultiline, Boolean(trailing) && styles.readBoxRow]}>
        <Text style={[styles.readValue, !hasValue && styles.readEmpty, { flex: 1 }]}>
          {hasValue ? value : emptyText}
        </Text>
        {trailing}
      </View>
    </View>
  );
};

export const SellerAccountScreen: React.FC<{
  onNavigateRoute?: (route: SellerRouteKey) => void;
}> = ({ onNavigateRoute }) => {
  const { user, businessRegistration, approvalStatus, refreshBusinessStatus, updateUserPhoto, signOut } =
    useAuth();
  const { width } = useResponsiveLayout();
  const isWide = width >= 880;
  const toast = useToast();

  const [profile, setProfile] = useState<SellerProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [showFullAccount, setShowFullAccount] = useState(false);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await sellerApi.getProfile();
      setProfile(data);
      await updateUserPhoto({
        hasProfilePhoto: Boolean(data.hasProfilePhoto),
        profilePhotoUrl: data.profilePhotoUrl ?? null,
        profilePhotoUpdatedAt: data.profilePhotoUpdatedAt ?? null,
      });
      if (isRefresh) {
        await refreshBusinessStatus();
      }
    } catch {
      // Fall back cleanly to authenticated JWT user fields if request fails
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshBusinessStatus, updateUserPhoto]);

  useEffect(() => {
    void loadProfile(false);
  }, [loadProfile]);

  const biz = profile?.businessRegistration ?? businessRegistration;
  const currentApprovalStatus =
    profile?.approvalStatus || biz?.approvalStatus || approvalStatus || 'NOT_SUBMITTED';
  const displayName = profile?.userName || user?.userName || 'Seller';
  const displayEmail = biz?.sellerEmail || profile?.email || user?.email || '';
  const displayMobile = profile?.mobile || user?.mobile || '';
  const regDate = biz?.createdDate
    ? formatBusinessDate(biz.createdDate)
    : profile?.registrationDate || '';
  const photoUrl = profile?.profilePhotoUrl ?? user?.profilePhotoUrl ?? null;
  const hasProfilePhoto = Boolean((profile?.hasProfilePhoto ?? user?.hasProfilePhoto ?? photoUrl) && photoUrl);

  const handleUploadSellerPhoto = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const uploaded = await pickAndUploadSellerPhoto();
      if (!uploaded) return;
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              hasProfilePhoto: uploaded.hasProfilePhoto,
              profilePhotoUrl: uploaded.profilePhotoUrl,
              profilePhotoUpdatedAt: uploaded.profilePhotoUpdatedAt,
              profilePhotoFileName: uploaded.profilePhotoFileName,
              profilePhotoContentType: uploaded.profilePhotoContentType,
            }
          : prev
      );
      await updateUserPhoto({
        hasProfilePhoto: uploaded.hasProfilePhoto,
        profilePhotoUrl: uploaded.profilePhotoUrl,
        profilePhotoUpdatedAt: uploaded.profilePhotoUpdatedAt,
      });
      toast.success('Seller profile photo updated!');
    } catch (err) {
      showAlert('Photo Upload Failed', (err as Error).message || 'Could not upload profile photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemoveSellerPhoto = () => {
    if (photoBusy || !hasProfilePhoto) return;
    showAlert(
      'Remove Profile Photo?',
      'This deletes your uploaded profile photo so only your initials are shown.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Photo',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setPhotoBusy(true);
              try {
                const res = await sellerApi.removeProfilePhoto();
                setProfile((prev) =>
                  prev
                    ? {
                        ...prev,
                        hasProfilePhoto: res.hasProfilePhoto,
                        profilePhotoUrl: res.profilePhotoUrl,
                        profilePhotoUpdatedAt: res.profilePhotoUpdatedAt,
                        profilePhotoFileName: null,
                        profilePhotoContentType: null,
                      }
                    : prev
                );
                await updateUserPhoto({
                  hasProfilePhoto: false,
                  profilePhotoUrl: null,
                  profilePhotoUpdatedAt: null,
                });
                toast.success('Profile photo removed.');
              } catch (err) {
                showAlert('Remove Failed', (err as Error).message || 'Could not remove photo.');
              } finally {
                setPhotoBusy(false);
              }
            })();
          },
        },
      ]
    );
  };

  const handleUnavailableBanner = () => {
    showAlert(
      'Shop Banner Not Supported Yet',
      'Shop Banner upload is not part of the existing database schema. You can upload your Seller Profile Photo below using dbo.SellerProfilePhotos.'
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
            onPress={handleUnavailableBanner}
            style={styles.addBannerTile}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={22} color="#1D4ED8" />
            <Text style={styles.addBannerText}>Add</Text>
          </TouchableOpacity>
          <View style={styles.bannerHintCol}>
            <Text style={styles.bannerTitle}>
              {biz?.businessName || 'Storefront & Seller Business Profile'}
            </Text>
            <Text style={styles.bannerSub}>
              Connected live to AccountforSeller and BusinessRegistrationDetails.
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
              <TouchableOpacity
                onPress={() => void handleUploadSellerPhoto()}
                disabled={photoBusy}
                activeOpacity={0.85}
                style={styles.avatarTapArea}
              >
                <SellerAvatar
                  uri={photoUrl}
                  name={displayName}
                  size={112}
                  fontSize={34}
                  borderColor="#E2E8F0"
                  borderWidth={3}
                />
                {photoBusy ? (
                  <View style={styles.avatarBusyOverlay}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  </View>
                ) : null}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleUploadSellerPhoto()}
                disabled={photoBusy}
                style={styles.avatarEditBadge}
                activeOpacity={0.85}
                accessibilityLabel="Upload seller photo"
              >
                <Ionicons name="camera" size={15} color="#1D4ED8" />
              </TouchableOpacity>
            </View>

            <View style={styles.photoActionRow}>
              <TouchableOpacity
                onPress={() => void handleUploadSellerPhoto()}
                disabled={photoBusy}
                style={styles.photoActionBtn}
              >
                <Ionicons name="cloud-upload-outline" size={14} color="#1D4ED8" />
                <Text style={styles.photoActionTxt}>
                  {hasProfilePhoto ? 'Change Photo' : 'Upload Photo'}
                </Text>
              </TouchableOpacity>
              {hasProfilePhoto ? (
                <TouchableOpacity
                  onPress={handleRemoveSellerPhoto}
                  disabled={photoBusy}
                  style={[styles.photoActionBtn, styles.photoRemoveBtn]}
                >
                  <Ionicons name="trash-outline" size={14} color={COLORS.dangerRed} />
                  <Text style={[styles.photoActionTxt, { color: COLORS.dangerRed }]}>Remove</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.profileName}>{displayName}</Text>

            {profile?.activeStatus ? (
              <View style={styles.badgeGroup}>
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeTxt}>{profile.activeStatus}</Text>
                </View>
                <StatusChip
                  compact
                  label={`Business: ${currentApprovalStatus}`}
                  tone={approvalStatusTone(currentApprovalStatus)}
                />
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

          {/* Right Business Information & Bank Account Information Card matching DB BusinessRegistrationDetails */}
          <View style={[styles.rightInfoCard, isWide && styles.rightCardWide]}>
            <View style={styles.sectionHeadRow}>
              <Text style={styles.sectionHeading}>Business Information</Text>
              {biz?.businessRegistrationId ? (
                <Text style={styles.regIdTag}>Reg #{biz.businessRegistrationId}</Text>
              ) : null}
            </View>
            <View style={styles.sectionLine} />

            <View style={styles.gridTwo}>
              <ProfileField label="SELLER EMAIL" value={displayEmail} />
              <ProfileField label="BUSINESS NAME" value={biz?.businessName} />
              <ProfileField label="BUSINESS TYPE" value={biz?.businessType} />
              <ProfileField
                label="BUSINESS REGISTRATION ADDRESS"
                value={biz?.businessRegistrationAddress}
                multiline
              />
              <ProfileField label="OFFICE ADDRESS" value={biz?.officeAddress} multiline />
              <ProfileField
                label="BUSINESS REGISTRATION NUMBER"
                value={biz?.businessRegistrationNumber}
              />
              <ProfileField label="GSTIN" value={biz?.gstin} emptyText="None / GST Exempt" />
              <ProfileField label="BUSINESS PAN" value={biz?.businessPAN} />
              <ProfileField label="YEAR OF ESTABLISHMENT" value={biz?.yearOfEstablishment} />
              <ProfileField label="BUSINESS CATEGORY" value={biz?.businessCategory} />
              <ProfileField label="REGISTRATION DATE" value={regDate} />
              <ProfileField
                label="APPROVAL STATUS"
                value={
                  biz?.reviewedDate
                    ? `${currentApprovalStatus} (${formatBusinessDate(biz.reviewedDate)})`
                    : currentApprovalStatus
                }
              />
            </View>

            <Text style={[styles.sectionHeading, { marginTop: 22 }]}>
              Bank Account Information
            </Text>
            <View style={styles.sectionLine} />

            <View style={styles.gridTwo}>
              <ProfileField label="ACCOUNT HOLDER NAME" value={biz?.accountHolderName} />
              <ProfileField label="BANK NAME" value={biz?.bankName} />
              <ProfileField
                label="ACCOUNT NUMBER"
                value={
                  biz?.accountNumber
                    ? showFullAccount
                      ? biz.accountNumber
                      : maskAccountNumber(biz.accountNumber)
                    : ''
                }
                trailing={
                  biz?.accountNumber ? (
                    <TouchableOpacity onPress={() => setShowFullAccount((v) => !v)}>
                      <Ionicons
                        name={showFullAccount ? 'eye-off-outline' : 'eye-outline'}
                        size={17}
                        color="#1D4ED8"
                      />
                    </TouchableOpacity>
                  ) : null
                }
              />
              <ProfileField label="IFSC CODE" value={biz?.ifscCode} />
              <ProfileField label="BRANCH NAME" value={biz?.branchName} />
            </View>

            {profile && !profile.extendedProfileSupported && profile.missingTablesNote ? (
              <View style={styles.schemaNotice}>
                <Ionicons name="information-circle-outline" size={18} color="#1D4ED8" />
                <Text style={styles.schemaNoticeText}>{profile.missingTablesNote}</Text>
              </View>
            ) : null}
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
  avatarTapArea: {
    position: 'relative',
    borderRadius: 56,
    overflow: 'hidden',
  },
  avatarBusyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
  },
  photoRemoveBtn: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  photoActionTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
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
  badgeGroup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  regIdTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  readBoxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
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
