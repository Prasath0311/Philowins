import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { sellerApi } from '../../api/endpoints';
import { PhilowinsBrand } from '../../components/common/PhilowinsBrand';
import { CalendarDatePickerModal } from '../../components/seller/CalendarDatePickerModal';
import { SelectPickerModal, type PickerOption } from '../../components/seller/SelectPickerModal';
import { SellerAvatar } from '../../components/seller/SellerAvatar';
import { pickAndUploadSellerPhoto } from '../../utils/sellerPhotoUpload';
import { useAuth } from '../../context/AuthContext';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type {
  BusinessRegistrationFieldOptions,
  BusinessRegistrationRecord,
  SellerBusinessRegistrationState,
} from '../../types/api.types';
import { PressableScale, ProgressBar, StatusChip, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import {
  approvalStatusTone,
  formatBusinessDate,
  formatLongEstablishmentDate,
  maskAccountNumber,
  parseEstablishmentDateToIso,
} from '../../utils/sellerBusinessFormat';

type SectionKey = 'business' | 'addresses' | 'tax' | 'bank';

const SECTIONS: Array<{ key: SectionKey; step: number; title: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { key: 'business', step: 1, title: 'Business Info', icon: 'business-outline' },
  { key: 'addresses', step: 2, title: 'Addresses', icon: 'location-outline' },
  { key: 'tax', step: 3, title: 'Tax Details', icon: 'document-text-outline' },
  { key: 'bank', step: 4, title: 'Bank & Submit', icon: 'card-outline' },
];

interface PickerState {
  title: string;
  selectedValue: string;
  options: PickerOption[];
  customPlaceholder: string;
  onSelect: (val: string) => void;
}

const FieldHeader: React.FC<{ label: string; required?: boolean; hint?: string; error?: string }> = ({
  label,
  required,
  hint,
  error,
}) => (
  <View style={styles.fieldHead}>
    <Text style={styles.fieldLabel}>
      {label}
      {required ? <Text style={styles.reqStar}> *</Text> : null}
    </Text>
    {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    {error ? <Text style={styles.fieldError}>{error}</Text> : null}
  </View>
);

const SummaryRow: React.FC<{ label: string; value?: string | null; trailing?: React.ReactNode }> = ({
  label,
  value,
  trailing,
}) => (
  <View style={styles.summaryRow}>
    <Text style={styles.summaryLabel}>{label}</Text>
    <View style={styles.summaryValWrap}>
      <Text style={styles.summaryVal}>{value && value.trim() ? value : '-'}</Text>
      {trailing}
    </View>
  </View>
);

export const SellerBusinessRegistrationScreen: React.FC = () => {
  const {
    user,
    businessRegistration,
    approvalStatus,
    updateSession,
    refreshBusinessStatus,
    updateUserPhoto,
    signOut,
  } = useAuth();
  const { width } = useResponsiveLayout();
  const isWide = width >= 820;
  const toast = useToast();
  const submitLock = useRef(false);

  const [stateData, setStateData] = useState<SellerBusinessRegistrationState | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [optionsData, setOptionsData] = useState<BusinessRegistrationFieldOptions>({
    businessTypes: [],
    businessCategories: [],
    bankNames: [],
    yearsOfEstablishment: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showFullAccount, setShowFullAccount] = useState(false);
  const [pickerState, setPickerState] = useState<PickerState | null>(null);
  const [dateModalOpen, setDateModalOpen] = useState(false);

  // Section-by-section step state
  const [sectionIdx, setSectionIdx] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Section 1: Business Info
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState('');
  const [yearOfEstablishment, setYearOfEstablishment] = useState('');

  // Section 2: Addresses
  const [businessRegistrationAddress, setBusinessRegistrationAddress] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');

  // Section 3: Tax
  const [businessPAN, setBusinessPAN] = useState('');
  const [gstin, setGstin] = useState('');

  // Section 4: Bank Account
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [branchName, setBranchName] = useState('');

  const hydrateFormFromRecord = useCallback((rec?: BusinessRegistrationRecord | null) => {
    if (!rec) return;
    setBusinessName((prev) => prev || rec.businessName || '');
    setBusinessType((prev) => prev || rec.businessType || '');
    setBusinessCategory((prev) => prev || rec.businessCategory || '');
    setBusinessRegistrationNumber((prev) => prev || rec.businessRegistrationNumber || '');
    setYearOfEstablishment((prev) => prev || rec.yearOfEstablishment || '');
    setBusinessRegistrationAddress((prev) => prev || rec.businessRegistrationAddress || '');
    setOfficeAddress((prev) => prev || rec.officeAddress || '');
    setBusinessPAN((prev) => prev || rec.businessPAN || '');
    setGstin((prev) => prev || rec.gstin || '');
    setAccountHolderName((prev) => prev || rec.accountHolderName || '');
    setBankName((prev) => prev || rec.bankName || '');
    setAccountNumber((prev) => prev || rec.accountNumber || '');
    setIfscCode((prev) => prev || rec.ifscCode || '');
    setBranchName((prev) => prev || rec.branchName || '');
  }, []);

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const [regRes, optsRes] = await Promise.all([
          sellerApi.getBusinessRegistration(),
          sellerApi.getBusinessRegistrationOptions().catch(() => ({
            businessTypes: [],
            businessCategories: [],
            bankNames: [],
            yearsOfEstablishment: [],
          })),
        ]);
        setStateData(regRes);
        setOptionsData(optsRes);
        hydrateFormFromRecord(regRes.businessRegistration || businessRegistration);

        if (user && regRes.approvalStatus && regRes.approvalStatus !== user.approvalStatus) {
          const refreshed = await refreshBusinessStatus();
          if (refreshed?.approvalStatus === 'Approved') {
            toast.success('Seller account approved! Opening Seller Hub...');
          }
        }
      } catch (err) {
        setLoadError((err as Error).message || 'Could not load Business Registration data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [businessRegistration, hydrateFormFromRecord, refreshBusinessStatus, toast, user]
  );

  useEffect(() => {
    void loadAll(false);
  }, []);

  const activeApprovalStatus = stateData?.approvalStatus || approvalStatus || 'NOT_SUBMITTED';
  const activeRecord = stateData?.businessRegistration ?? businessRegistration;
  const sellerEmail = stateData?.seller?.email || user?.email || '';
  const sellerName = stateData?.seller?.userName || user?.userName || 'Seller';
  const sellerMobile = stateData?.seller?.mobile || user?.mobile || '';
  const photoUrl =
    stateData?.profilePhotoUrl ?? stateData?.seller?.profilePhotoUrl ?? user?.profilePhotoUrl ?? null;
  const hasPhoto = Boolean(photoUrl);

  const handleUploadPhoto = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const uploaded = await pickAndUploadSellerPhoto();
      if (!uploaded) return;
      setStateData((prev) =>
        prev
          ? {
              ...prev,
              hasProfilePhoto: uploaded.hasProfilePhoto,
              profilePhotoUrl: uploaded.profilePhotoUrl,
              profilePhotoUpdatedAt: uploaded.profilePhotoUpdatedAt,
              seller: {
                ...prev.seller,
                hasProfilePhoto: uploaded.hasProfilePhoto,
                profilePhotoUrl: uploaded.profilePhotoUrl,
                profilePhotoUpdatedAt: uploaded.profilePhotoUpdatedAt,
              },
            }
          : prev
      );
      await updateUserPhoto({
        hasProfilePhoto: uploaded.hasProfilePhoto,
        profilePhotoUrl: uploaded.profilePhotoUrl,
        profilePhotoUpdatedAt: uploaded.profilePhotoUpdatedAt,
      });
      toast.success('Seller profile photo uploaded!');
    } catch (err) {
      showAlert('Photo Upload Failed', (err as Error).message || 'Could not upload photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = () => {
    if (photoBusy || !hasPhoto) return;
    showAlert(
      'Remove Profile Photo?',
      'Remove your uploaded profile photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setPhotoBusy(true);
              try {
                await sellerApi.removeProfilePhoto();
                setStateData((prev) =>
                  prev
                    ? {
                        ...prev,
                        hasProfilePhoto: false,
                        profilePhotoUrl: null,
                        profilePhotoUpdatedAt: null,
                        seller: {
                          ...prev.seller,
                          hasProfilePhoto: false,
                          profilePhotoUrl: null,
                          profilePhotoUpdatedAt: null,
                        },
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

  const isPendingReview = activeApprovalStatus === 'Pending';
  const isSuspended = activeApprovalStatus === 'Suspended';
  const isRejected = activeApprovalStatus === 'Rejected';
  const currentSection = SECTIONS[sectionIdx];

  const validateSection = (key: SectionKey): Record<string, string> => {
    const e: Record<string, string> = {};
    if (key === 'business') {
      if (businessName.trim().length < 2) e.businessName = 'Enter legal / business name.';
      if (businessType.trim().length < 2) e.businessType = 'Select or enter business type.';
      if (businessCategory.trim().length < 2) e.businessCategory = 'Select or enter business category.';
      if (businessRegistrationNumber.trim().length < 2) {
        e.businessRegistrationNumber = 'Enter business registration number.';
      }
      if (yearOfEstablishment.trim().length < 2) {
        e.yearOfEstablishment = 'Enter year or date of establishment.';
      }
    } else if (key === 'addresses') {
      if (businessRegistrationAddress.trim().length < 5) {
        e.businessRegistrationAddress = 'Enter complete business registration address.';
      }
      if (officeAddress.trim().length < 5) {
        e.officeAddress = 'Enter complete office address.';
      }
    } else if (key === 'tax') {
      if (businessPAN.trim().length < 5 || businessPAN.trim().length > 10) {
        e.businessPAN = 'Enter valid PAN (5–10 characters).';
      }
      if (gstin.trim().length > 15) {
        e.gstin = 'GSTIN cannot exceed 15 characters.';
      }
    } else if (key === 'bank') {
      if (accountHolderName.trim().length < 2) {
        e.accountHolderName = 'Enter bank account holder name.';
      }
      if (bankName.trim().length < 2) {
        e.bankName = 'Select or enter bank name.';
      }
      if (accountNumber.trim().length < 4 || accountNumber.trim().length > 34) {
        e.accountNumber = 'Enter valid account number.';
      }
      if (ifscCode.trim().length < 4 || ifscCode.trim().length > 11) {
        e.ifscCode = 'Enter valid IFSC code (up to 11 characters).';
      }
      if (branchName.trim().length < 2) {
        e.branchName = 'Enter bank branch name.';
      }
    }
    return e;
  };

  const handleNextSection = () => {
    const stepErrors = validateSection(currentSection.key);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      showAlert('Complete This Section', Object.values(stepErrors)[0]);
      return;
    }
    setSectionIdx((prev) => Math.min(SECTIONS.length - 1, prev + 1));
  };

  const handleSelectSection = (targetIdx: number) => {
    if (targetIdx <= sectionIdx) {
      setErrors({});
      setSectionIdx(targetIdx);
      return;
    }
    // Validate intermediate sections forward
    for (let idx = sectionIdx; idx < targetIdx; idx += 1) {
      const stepErrs = validateSection(SECTIONS[idx].key);
      if (Object.keys(stepErrs).length > 0) {
        setErrors(stepErrs);
        setSectionIdx(idx);
        showAlert('Complete Current Section', Object.values(stepErrs)[0]);
        return;
      }
    }
    setErrors({});
    setSectionIdx(targetIdx);
  };

  const handleSubmit = async () => {
    if (submitLock.current) return;
    for (let idx = 0; idx < SECTIONS.length; idx += 1) {
      const stepErrors = validateSection(SECTIONS[idx].key);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setSectionIdx(idx);
        showAlert(`Check ${SECTIONS[idx].title}`, Object.values(stepErrors)[0]);
        return;
      }
    }

    submitLock.current = true;
    setSubmitting(true);
    try {
      const res = await sellerApi.submitBusinessRegistration({
        businessName: businessName.trim(),
        businessRegistrationAddress: businessRegistrationAddress.trim(),
        officeAddress: officeAddress.trim(),
        businessType: businessType.trim(),
        businessRegistrationNumber: businessRegistrationNumber.trim(),
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        businessPAN: businessPAN.trim().toUpperCase(),
        yearOfEstablishment: yearOfEstablishment.trim(),
        businessCategory: businessCategory.trim(),
        accountHolderName: accountHolderName.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        ifscCode: ifscCode.trim().toUpperCase(),
        branchName: branchName.trim(),
      });
      setStateData({
        seller: res.seller,
        tableSupported: res.tableSupported,
        hasApprovalColumns: res.hasApprovalColumns,
        approvalStatus: res.approvalStatus,
        rejectionReason: res.rejectionReason,
        reviewedDate: res.reviewedDate,
        businessRegistration: res.businessRegistration,
      });
      await updateSession(res.token, res.user, res.businessRegistration);
      toast.success('Business details submitted for Admin approval.');
    } catch (err) {
      showAlert('Submission Error', (err as Error).message);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const handleRefreshStatus = async () => {
    const refreshed = await refreshBusinessStatus();
    if (!refreshed) {
      showAlert('Status Check Failed', 'Could not reach server. Please try again.');
      return;
    }
    if (refreshed.approvalStatus === 'Approved') {
      toast.success('Approved! Opening Seller Dashboard...');
    } else if (refreshed.approvalStatus === 'Rejected') {
      toast.error('Application rejected. Review the reason and re-submit.');
      hydrateFormFromRecord(refreshed.businessRegistration);
      void loadAll(true);
    } else {
      toast.info(`Current status: ${refreshed.approvalStatus}`);
      void loadAll(true);
    }
  };

  const toPickerOptions = useMemo(
    () => (list: Array<{ label: string; count?: number }>): PickerOption[] =>
      (list || []).map((item) => ({ label: item.label, value: item.label, count: item.count })),
    []
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topHeader}>
        <View style={styles.brandGroup}>
          <PhilowinsBrand compact />
          <Text style={styles.headerBadge}>SELLER VERIFICATION</Text>
        </View>
        <View style={styles.topActions}>
          <TouchableOpacity onPress={() => void handleRefreshStatus()} style={styles.headerBtn}>
            <Ionicons name="refresh-outline" size={16} color="#FFFFFF" />
            <Text style={styles.headerBtnTxt}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void signOut()} style={styles.logoutChip}>
            <Ionicons name="log-out-outline" size={15} color="#FCA5A5" />
            <Text style={styles.logoutTxt}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, isWide && styles.scrollWide]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void loadAll(true)} />
          }
          keyboardShouldPersistTaps="handled"
        >
          {/* Connected DB Account Banner */}
          <View style={styles.sellerBanner}>
            <View style={styles.sellerBannerLeft}>
              <TouchableOpacity
                onPress={() => void handleUploadPhoto()}
                disabled={photoBusy}
                style={styles.avatarWrap}
                activeOpacity={0.85}
              >
                <SellerAvatar
                  uri={photoUrl}
                  name={sellerName}
                  size={52}
                  fontSize={17}
                  borderColor="#CBD5E1"
                  borderWidth={2}
                />
                <View style={styles.avatarCamBadge}>
                  {photoBusy ? (
                    <ActivityIndicator size={10} color="#1D4ED8" />
                  ) : (
                    <Ionicons name="camera" size={11} color="#1D4ED8" />
                  )}
                </View>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.sellerName}>{sellerName}</Text>
                <Text style={styles.sellerMeta} numberOfLines={1}>
                  {sellerEmail} · {sellerMobile}
                </Text>
                <View style={styles.bannerPhotoActions}>
                  <TouchableOpacity
                    onPress={() => void handleUploadPhoto()}
                    disabled={photoBusy}
                    style={styles.miniPhotoBtn}
                  >
                    <Ionicons name="cloud-upload-outline" size={12} color="#1D4ED8" />
                    <Text style={styles.miniPhotoTxt}>
                      {hasPhoto ? 'Change Photo' : 'Upload Photo'}
                    </Text>
                  </TouchableOpacity>
                  {hasPhoto ? (
                    <TouchableOpacity
                      onPress={handleRemovePhoto}
                      disabled={photoBusy}
                      style={[styles.miniPhotoBtn, styles.miniPhotoRemoveBtn]}
                    >
                      <Text style={[styles.miniPhotoTxt, { color: COLORS.dangerRed }]}>Remove</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
            <StatusChip
              label={
                activeApprovalStatus === 'NOT_SUBMITTED'
                  ? 'Registration Required'
                  : `Status: ${activeApprovalStatus}`
              }
              tone={approvalStatusTone(activeApprovalStatus)}
            />
          </View>

          {loading && !stateData ? (
            <View style={styles.centerCard}>
              <ActivityIndicator size="large" color={COLORS.charcoalDark} />
              <Text style={styles.centerSub}>Connecting your seller account to database...</Text>
            </View>
          ) : loadError && !stateData ? (
            <View style={styles.centerCard}>
              <Ionicons name="alert-circle-outline" size={34} color={COLORS.dangerRed} />
              <Text style={styles.errTitle}>{loadError}</Text>
              <PressableScale onPress={() => void loadAll(false)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>Retry</Text>
              </PressableScale>
            </View>
          ) : isPendingReview || isSuspended ? (
            <View style={{ gap: 14 }}>
              <View style={[styles.statusCard, isSuspended ? styles.statusCardDanger : styles.statusCardWarn]}>
                <View style={styles.statusIconRow}>
                  <Ionicons
                    name={isSuspended ? 'ban-outline' : 'time-outline'}
                    size={26}
                    color={isSuspended ? COLORS.dangerRed : '#B45309'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusTitle}>
                      {isSuspended
                        ? 'Seller Business Suspended'
                        : 'Business Registration Under Admin Review'}
                    </Text>
                    <Text style={styles.statusSub}>
                      {isSuspended
                        ? activeRecord?.rejectionReason ||
                          'Your business account is currently suspended by Admin.'
                        : 'Your Business & Bank details are saved in database. Once Admin approves your application, Seller Dashboard and Products will unlock automatically.'}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusMetaRow}>
                  <Text style={styles.statusMetaTxt}>
                    Reg ID: #{activeRecord?.businessRegistrationId || '-'}
                  </Text>
                  <Text style={styles.statusMetaTxt}>
                    Submitted: {formatBusinessDate(activeRecord?.createdDate)}
                  </Text>
                </View>

                <PressableScale onPress={() => void handleRefreshStatus()} style={styles.checkStatusBtn}>
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.checkStatusBtnTxt}>Check Approval Status Now</Text>
                </PressableScale>
              </View>

              {activeRecord ? (
                <View style={styles.readGrid}>
                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryHeading}>1. Business Identity</Text>
                    <SummaryRow label="Business Name" value={activeRecord.businessName} />
                    <SummaryRow label="Business Type" value={activeRecord.businessType} />
                    <SummaryRow label="Category" value={activeRecord.businessCategory} />
                    <SummaryRow label="Reg. Number" value={activeRecord.businessRegistrationNumber} />
                    <SummaryRow label="Established" value={activeRecord.yearOfEstablishment} />
                  </View>

                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryHeading}>2. Addresses</Text>
                    <SummaryRow
                      label="Reg. Address"
                      value={activeRecord.businessRegistrationAddress}
                    />
                    <SummaryRow label="Office Address" value={activeRecord.officeAddress} />
                  </View>

                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryHeading}>3. Tax Details</Text>
                    <SummaryRow label="Business PAN" value={activeRecord.businessPAN} />
                    <SummaryRow label="GSTIN" value={activeRecord.gstin || 'Not provided'} />
                  </View>

                  <View style={styles.summaryCard}>
                    <Text style={styles.summaryHeading}>4. Bank Account Details</Text>
                    <SummaryRow label="Account Holder" value={activeRecord.accountHolderName} />
                    <SummaryRow label="Bank Name" value={activeRecord.bankName} />
                    <SummaryRow
                      label="Account No."
                      value={
                        showFullAccount
                          ? activeRecord.accountNumber
                          : maskAccountNumber(activeRecord.accountNumber)
                      }
                      trailing={
                        <TouchableOpacity onPress={() => setShowFullAccount((v) => !v)}>
                          <Ionicons
                            name={showFullAccount ? 'eye-off-outline' : 'eye-outline'}
                            size={16}
                            color="#1D4ED8"
                          />
                        </TouchableOpacity>
                      }
                    />
                    <SummaryRow label="IFSC Code" value={activeRecord.ifscCode} />
                    <SummaryRow label="Branch Name" value={activeRecord.branchName} />
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {isRejected ? (
                <View style={styles.rejectBanner}>
                  <Ionicons name="warning-outline" size={22} color={COLORS.dangerRed} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rejectTitle}>Previous Submission Rejected</Text>
                    <Text style={styles.rejectReason}>
                      {activeRecord?.rejectionReason ||
                        'Admin rejected your previous registration. Update your details below and re-submit.'}
                    </Text>
                    {activeRecord?.reviewedDate ? (
                      <Text style={styles.rejectDate}>
                        Reviewed: {formatBusinessDate(activeRecord.reviewedDate)}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {/* Step-by-step progress header */}
              <View style={styles.wizardCard}>
                <Text style={styles.wizardTitle}>Seller Business Registration</Text>
                <Text style={styles.wizardSub}>
                  Complete each section carefully. Connected seller email: {sellerEmail}
                </Text>

                <ProgressBar
                  done={sectionIdx + 1}
                  total={SECTIONS.length}
                  label={`Section ${sectionIdx + 1} of ${SECTIONS.length}: ${currentSection.title}`}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.stepTabsRow}
                >
                  {SECTIONS.map((sec, idx) => {
                    const active = idx === sectionIdx;
                    const done = idx < sectionIdx;
                    return (
                      <TouchableOpacity
                        key={sec.key}
                        onPress={() => handleSelectSection(idx)}
                        style={[
                          styles.stepPill,
                          active && styles.stepPillActive,
                          done && styles.stepPillDone,
                        ]}
                      >
                        <Ionicons
                          name={done ? 'checkmark-circle' : sec.icon}
                          size={15}
                          color={active ? '#FFFFFF' : done ? '#15803D' : '#475569'}
                        />
                        <Text
                          style={[
                            styles.stepPillTxt,
                            active && styles.stepPillTxtActive,
                            done && styles.stepPillTxtDone,
                          ]}
                        >
                          {sec.step}. {sec.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Active Form Section */}
              <View style={styles.formCard}>
                {currentSection.key === 'business' ? (
                  <View style={styles.sectionBody}>
                    <Text style={styles.sectionHeading}>Section 1: Business Identity</Text>

                    <FieldHeader label="Business Name" required error={errors.businessName} />
                    <TextInput
                      value={businessName}
                      onChangeText={setBusinessName}
                      maxLength={200}
                      placeholder="Registered / Shop Business Name"
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, errors.businessName && styles.inputErr]}
                    />

                    <View style={[styles.rowTwo, !isWide && styles.colOne]}>
                      <View style={styles.col}>
                        <FieldHeader
                          label="Business Type"
                          required
                          hint="From DB + custom"
                          error={errors.businessType}
                        />
                        <TouchableOpacity
                          onPress={() =>
                            setPickerState({
                              title: 'Select Business Type',
                              selectedValue: businessType,
                              options: toPickerOptions(optionsData.businessTypes),
                              customPlaceholder: 'e.g. LLP, Proprietorship, Pvt Ltd',
                              onSelect: setBusinessType,
                            })
                          }
                          style={[styles.selectBtn, errors.businessType && styles.inputErr]}
                        >
                          <Text style={[styles.selectTxt, !businessType && styles.placeholder]}>
                            {businessType || 'Select or enter Business Type'}
                          </Text>
                          <Ionicons name="chevron-down" size={16} color="#64748B" />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.col}>
                        <FieldHeader
                          label="Business Category"
                          required
                          hint="Nature of business (not product category)"
                          error={errors.businessCategory}
                        />
                        <TouchableOpacity
                          onPress={() =>
                            setPickerState({
                              title: 'Select Business Category',
                              selectedValue: businessCategory,
                              options: toPickerOptions(optionsData.businessCategories),
                              customPlaceholder: 'e.g. Ecommerce, Retail, Wholesale, Manufacturer',
                              onSelect: setBusinessCategory,
                            })
                          }
                          style={[styles.selectBtn, errors.businessCategory && styles.inputErr]}
                        >
                          <Text style={[styles.selectTxt, !businessCategory && styles.placeholder]}>
                            {businessCategory || 'e.g. Ecommerce, Retail, Wholesale'}
                          </Text>
                          <Ionicons name="chevron-down" size={16} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={[styles.rowTwo, !isWide && styles.colOne]}>
                      <View style={styles.col}>
                        <FieldHeader
                          label="Business Registration Number"
                          required
                          hint="Govt Udyam / Shop Act / MSME / LLP / CIN Reg. No."
                          error={errors.businessRegistrationNumber}
                        />
                        <TextInput
                          value={businessRegistrationNumber}
                          onChangeText={setBusinessRegistrationNumber}
                          maxLength={50}
                          placeholder="e.g. UDYAM-TN-01-0012345 or Shop Act No."
                          placeholderTextColor="#94A3B8"
                          style={[styles.input, errors.businessRegistrationNumber && styles.inputErr]}
                        />
                      </View>

                      <View style={styles.col}>
                        <FieldHeader
                          label="Date of Establishment"
                          required
                          hint="Tap calendar to select establishment date"
                          error={errors.yearOfEstablishment}
                        />
                        <TouchableOpacity
                          onPress={() => setDateModalOpen(true)}
                          style={[styles.selectBtn, errors.yearOfEstablishment && styles.inputErr]}
                          activeOpacity={0.82}
                        >
                          <View style={styles.dateValueRow}>
                            <Ionicons name="calendar-outline" size={17} color="#1D4ED8" />
                            <Text
                              style={[
                                styles.selectTxt,
                                !yearOfEstablishment && styles.placeholder,
                              ]}
                              numberOfLines={1}
                            >
                              {yearOfEstablishment || 'Select Establishment Date'}
                            </Text>
                          </View>
                          <Ionicons name="chevron-down" size={16} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ) : null}

                {currentSection.key === 'addresses' ? (
                  <View style={styles.sectionBody}>
                    <Text style={styles.sectionHeading}>Section 2: Business & Office Address</Text>

                    <FieldHeader
                      label="Business Registration Address"
                      required
                      error={errors.businessRegistrationAddress}
                    />
                    <TextInput
                      value={businessRegistrationAddress}
                      onChangeText={setBusinessRegistrationAddress}
                      maxLength={500}
                      multiline
                      numberOfLines={3}
                      placeholder="Door no, street, city, state, pincode"
                      placeholderTextColor="#94A3B8"
                      style={[
                        styles.input,
                        styles.textArea,
                        errors.businessRegistrationAddress && styles.inputErr,
                      ]}
                    />

                    <View style={styles.copyAddrRow}>
                      <TouchableOpacity
                        onPress={() => setOfficeAddress(businessRegistrationAddress)}
                        style={styles.copyChip}
                      >
                        <Ionicons name="copy-outline" size={14} color="#1D4ED8" />
                        <Text style={styles.copyChipTxt}>Copy Registration Address to Office</Text>
                      </TouchableOpacity>
                    </View>

                    <FieldHeader label="Office Address" required error={errors.officeAddress} />
                    <TextInput
                      value={officeAddress}
                      onChangeText={setOfficeAddress}
                      maxLength={500}
                      multiline
                      numberOfLines={3}
                      placeholder="Operational office / pickup address"
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, styles.textArea, errors.officeAddress && styles.inputErr]}
                    />
                  </View>
                ) : null}

                {currentSection.key === 'tax' ? (
                  <View style={styles.sectionBody}>
                    <Text style={styles.sectionHeading}>Section 3: Tax & Compliance</Text>

                    <FieldHeader
                      label="Business PAN"
                      required
                      hint="Max 10 characters"
                      error={errors.businessPAN}
                    />
                    <TextInput
                      value={businessPAN}
                      onChangeText={(txt) => setBusinessPAN(txt.toUpperCase())}
                      autoCapitalize="characters"
                      maxLength={10}
                      placeholder="e.g. FBHPS2666P"
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, errors.businessPAN && styles.inputErr]}
                    />

                    <FieldHeader
                      label="GSTIN"
                      hint="Optional (max 15 characters)"
                      error={errors.gstin}
                    />
                    <TextInput
                      value={gstin}
                      onChangeText={(txt) => setGstin(txt.toUpperCase())}
                      autoCapitalize="characters"
                      maxLength={15}
                      placeholder="Leave blank if GST exempt"
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, errors.gstin && styles.inputErr]}
                    />
                  </View>
                ) : null}

                {currentSection.key === 'bank' ? (
                  <View style={styles.sectionBody}>
                    <Text style={styles.sectionHeading}>Section 4: Bank Account & Submit</Text>

                    <View style={[styles.rowTwo, !isWide && styles.colOne]}>
                      <View style={styles.col}>
                        <FieldHeader
                          label="Account Holder Name"
                          required
                          error={errors.accountHolderName}
                        />
                        <TextInput
                          value={accountHolderName}
                          onChangeText={setAccountHolderName}
                          maxLength={200}
                          placeholder="Name on bank account"
                          placeholderTextColor="#94A3B8"
                          style={[styles.input, errors.accountHolderName && styles.inputErr]}
                        />
                      </View>

                      <View style={styles.col}>
                        <FieldHeader
                          label="Bank Name"
                          required
                          hint="From DB + custom"
                          error={errors.bankName}
                        />
                        <TouchableOpacity
                          onPress={() =>
                            setPickerState({
                              title: 'Select Bank Name',
                              selectedValue: bankName,
                              options: toPickerOptions(optionsData.bankNames),
                              customPlaceholder: 'Enter bank name (e.g. HDFC, SBI)',
                              onSelect: setBankName,
                            })
                          }
                          style={[styles.selectBtn, errors.bankName && styles.inputErr]}
                        >
                          <Text style={[styles.selectTxt, !bankName && styles.placeholder]}>
                            {bankName || 'Select or enter Bank Name'}
                          </Text>
                          <Ionicons name="chevron-down" size={16} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={[styles.rowTwo, !isWide && styles.colOne]}>
                      <View style={styles.col}>
                        <FieldHeader
                          label="Account Number"
                          required
                          error={errors.accountNumber}
                        />
                        <TextInput
                          value={accountNumber}
                          onChangeText={setAccountNumber}
                          maxLength={34}
                          placeholder="Bank account number"
                          placeholderTextColor="#94A3B8"
                          style={[styles.input, errors.accountNumber && styles.inputErr]}
                        />
                      </View>

                      <View style={styles.col}>
                        <FieldHeader
                          label="IFSC Code"
                          required
                          hint="Up to 11 chars"
                          error={errors.ifscCode}
                        />
                        <TextInput
                          value={ifscCode}
                          onChangeText={(txt) => setIfscCode(txt.toUpperCase())}
                          autoCapitalize="characters"
                          maxLength={11}
                          placeholder="e.g. HDFC0001234"
                          placeholderTextColor="#94A3B8"
                          style={[styles.input, errors.ifscCode && styles.inputErr]}
                        />
                      </View>
                    </View>

                    <FieldHeader label="Branch Name" required error={errors.branchName} />
                    <TextInput
                      value={branchName}
                      onChangeText={setBranchName}
                      maxLength={150}
                      placeholder="Bank branch city / area"
                      placeholderTextColor="#94A3B8"
                      style={[styles.input, errors.branchName && styles.inputErr]}
                    />

                    <View style={styles.reviewBox}>
                      <Text style={styles.reviewTitle}>Ready to Connect Seller Profile</Text>
                      <Text style={styles.reviewLine}>Seller Email: {sellerEmail}</Text>
                      <Text style={styles.reviewLine}>
                        Business: {businessName || '-'} ({businessType || '-'} · {businessCategory || '-'})
                      </Text>
                      <Text style={styles.reviewLine}>
                        PAN / GSTIN: {businessPAN || '-'} / {gstin.trim() || 'None'}
                      </Text>
                      <Text style={styles.reviewLine}>
                        Bank: {bankName || '-'} · {maskAccountNumber(accountNumber)} · {ifscCode || '-'}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {/* Navigation Footer */}
                <View style={styles.navFooter}>
                  {sectionIdx > 0 ? (
                    <TouchableOpacity
                      onPress={() => {
                        setErrors({});
                        setSectionIdx((prev) => Math.max(0, prev - 1));
                      }}
                      style={styles.backBtn}
                    >
                      <Ionicons name="arrow-back" size={16} color="#1E293B" />
                      <Text style={styles.backBtnTxt}>Previous</Text>
                    </TouchableOpacity>
                  ) : (
                    <View />
                  )}

                  {sectionIdx < SECTIONS.length - 1 ? (
                    <PressableScale onPress={handleNextSection} style={styles.primaryBtn}>
                      <Text style={styles.primaryBtnTxt}>Next Section</Text>
                      <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                    </PressableScale>
                  ) : (
                    <PressableScale
                      onPress={() => void handleSubmit()}
                      disabled={submitting}
                      style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#111827" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle-outline" size={18} color="#111827" />
                          <Text style={styles.submitBtnTxt}>Submit Business Registration</Text>
                        </>
                      )}
                    </PressableScale>
                  )}
                </View>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {pickerState ? (
        <SelectPickerModal
          visible={Boolean(pickerState)}
          title={pickerState.title}
          options={pickerState.options}
          selectedValue={pickerState.selectedValue}
          allowCustom
          customPlaceholder={pickerState.customPlaceholder}
          onSelect={pickerState.onSelect}
          onClose={() => setPickerState(null)}
        />
      ) : null}

      <CalendarDatePickerModal
        visible={dateModalOpen}
        title="Select Date of Establishment"
        selectedDate={parseEstablishmentDateToIso(yearOfEstablishment)}
        onSelectDate={(iso) => {
          setYearOfEstablishment(formatLongEstablishmentDate(iso));
          setErrors((prev) => {
            if (!prev.yearOfEstablishment) return prev;
            const next = { ...prev };
            delete next.yearOfEstablishment;
            return next;
          });
        }}
        onClose={() => setDateModalOpen(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3F4F6' },
  topHeader: {
    backgroundColor: COLORS.charcoalDark,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  headerBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.brandYellow,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  headerBtnTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  logoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(239,68,68,0.18)',
  },
  logoutTxt: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },

  scrollContent: { padding: SPACING.md, paddingBottom: 40, gap: 14 },
  scrollWide: { maxWidth: 940, width: '100%', alignSelf: 'center' },

  sellerBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  sellerBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 },
  avatarWrap: {
    position: 'relative',
  },
  avatarCamBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerPhotoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
    flexWrap: 'wrap',
  },
  miniPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  miniPhotoRemoveBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  miniPhotoTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  sellerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  sellerMeta: { fontSize: 12.5, color: '#475569', fontWeight: '500' },

  centerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  centerSub: { fontSize: 13.5, color: '#475569', fontWeight: '600' },
  errTitle: { fontSize: 14, color: COLORS.dangerRed, fontWeight: '700', textAlign: 'center' },

  statusCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  statusCardWarn: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  statusCardDanger: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  statusIconRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  statusTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  statusSub: { fontSize: 13, color: '#334155', lineHeight: 19 },
  statusMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  statusMetaTxt: { fontSize: 12, fontWeight: '700', color: '#475569' },
  checkStatusBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.charcoalDark,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkStatusBtnTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  readGrid: { gap: 12 },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    gap: 8,
  },
  summaryHeading: { fontSize: 14.5, fontWeight: '800', color: '#1E3A8A', marginBottom: 2 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  summaryLabel: { fontSize: 12.5, fontWeight: '700', color: '#64748B', minWidth: 120 },
  summaryValWrap: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  summaryVal: { fontSize: 13, fontWeight: '600', color: '#0F172A', textAlign: 'right', flexShrink: 1 },

  rejectBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: RADIUS.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  rejectTitle: { fontSize: 14, fontWeight: '800', color: '#991B1B' },
  rejectReason: { fontSize: 13, color: '#7F1D1D', marginTop: 2, fontWeight: '600' },
  rejectDate: { fontSize: 11.5, color: '#B91C1C', marginTop: 4 },

  wizardCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
  },
  wizardTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  wizardSub: { fontSize: 12.5, color: '#475569', marginTop: 2 },
  stepTabsRow: { gap: 8, paddingTop: 12 },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  stepPillActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  stepPillDone: { backgroundColor: '#F0FDF4', borderColor: '#86EFAC' },
  stepPillTxt: { fontSize: 12, fontWeight: '700', color: '#334155' },
  stepPillTxtActive: { color: '#FFFFFF' },
  stepPillTxtDone: { color: '#15803D' },

  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
    gap: 16,
  },
  sectionBody: { gap: 10 },
  sectionHeading: { fontSize: 15.5, fontWeight: '800', color: '#1E40AF', marginBottom: 4 },
  rowTwo: { flexDirection: 'row', gap: 14 },
  colOne: { flexDirection: 'column', gap: 10 },
  col: { flex: 1, gap: 6 },
  fieldHead: { gap: 2, marginTop: 4 },
  fieldLabel: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  reqStar: { color: COLORS.dangerRed },
  fieldHint: { fontSize: 11, color: '#64748B' },
  fieldError: { fontSize: 11.5, color: COLORS.dangerRed, fontWeight: '700' },

  input: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: { minHeight: 86, textAlignVertical: 'top' },
  inputErr: { borderColor: COLORS.dangerRed, backgroundColor: '#FEF2F2' },

  selectBtn: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectTxt: { flex: 1, fontSize: 14, color: '#0F172A', fontWeight: '600' },
  placeholder: { color: '#94A3B8', fontWeight: '400' },
  dateValueRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },

  inlineActionInput: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickMiniBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  copyAddrRow: { flexDirection: 'row', marginTop: 4 },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  copyChipTxt: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },

  reviewBox: {
    marginTop: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 4,
  },
  reviewTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
  reviewLine: { fontSize: 12, color: '#334155', fontWeight: '600' },

  navFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 10,
  },
  backBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtnTxt: { fontSize: 13.5, fontWeight: '700', color: '#1E293B' },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.charcoalDark,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryBtnTxt: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  submitBtn: {
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnTxt: { fontSize: 14, fontWeight: '800', color: '#111827' },
});
