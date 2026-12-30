import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sellerApi, sellerLookupApi } from '../../api/endpoints';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { CatalogSegment, SellerProductSummary, SellerSizeStockMap } from '../../types/api.types';
import { PressableScale, ProgressBar, StatusChip, useToast } from '../../ui';
import { showAlert } from '../../utils/alert';
import { formatInr } from '../../utils/currency';
import { apiClient, resolveMediaUrl } from '../../api/client';
import { PickerOption, SelectPickerModal } from './SelectPickerModal';

type ApparelSegment = 'womens' | 'mens' | 'girls' | 'boys';
type SizeKey = keyof SellerSizeStockMap;
type YesNoValue = '' | 'Yes' | 'No';
type FormTabId = 'basics' | 'images' | 'fabric' | 'sizes' | 'origin' | 'specs' | 'pricing' | 'packaging';

interface FormTabDef {
  id: FormTabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const APPAREL_FORM_TABS: FormTabDef[] = [
  { id: 'basics', label: '1. Basics', icon: 'pricetag-outline' },
  { id: 'images', label: '2. Images', icon: 'images-outline' },
  { id: 'fabric', label: '3. Fabric', icon: 'color-palette-outline' },
  { id: 'sizes', label: '4. Sizes', icon: 'resize-outline' },
  { id: 'pricing', label: '5. Pricing', icon: 'cash-outline' },
  { id: 'packaging', label: '6. Details', icon: 'document-text-outline' },
];

const ELECTRONICS_FORM_TABS: FormTabDef[] = [
  { id: 'basics', label: '1. Basics', icon: 'hardware-chip-outline' },
  { id: 'images', label: '2. Images', icon: 'images-outline' },
  { id: 'origin', label: '3. Origin', icon: 'business-outline' },
  { id: 'specs', label: '4. Specs', icon: 'options-outline' },
  { id: 'pricing', label: '5. Pricing', icon: 'cash-outline' },
];

function resolveErrorTab(errorKey: string, isElectronics: boolean): FormTabId {
  if (['gender', 'categoryName', 'productName', 'productList'].includes(errorKey)) {
    return 'basics';
  }
  if (errorKey === 'description' && !isElectronics) {
    return 'packaging';
  }
  return 'pricing';
}

const APPAREL_SIZE_KEYS: Array<{ key: SizeKey; label: string }> = [
  { key: 'XS', label: 'XS' },
  { key: 'S', label: 'S' },
  { key: 'M', label: 'M' },
  { key: 'L', label: 'L' },
  { key: 'XL', label: 'XL' },
  { key: 'XXL', label: '2XL' },
  { key: 'XXXL', label: '3XL' },
  { key: 'XXXXL', label: '4XL' },
];

const GENDER_OPTIONS: Array<{ segment: ApparelSegment; label: string; genderVal: string }> = [
  { segment: 'womens', label: 'Women', genderVal: 'Women' },
  { segment: 'mens', label: 'Men', genderVal: 'Men' },
  { segment: 'girls', label: 'Female Kids (Girls)', genderVal: 'Girls' },
  { segment: 'boys', label: 'Male Kids (Boys)', genderVal: 'Boys' },
];

interface SlotImageState {
  slot: number;
  remoteUrl?: string;
  localUri?: string;
  mimeType?: string;
}

interface FormSnapshot {
  segment: CatalogSegment;
  gender: string;
  categoryName: string;
  productName: string;
  brandName: string;
  material: string;
  color: string;
  sizeSummary: string;
  sizeFlags: Record<SizeKey, YesNoValue>;
  stockBySize: Record<SizeKey, string>;
  pattern: string;
  styleName: string;
  fitType: string;
  pantLength: string;
  sleeveType: string;
  neckStyle: string;
  closureType: string;
  price: string;
  discount: string;
  isAvailable: YesNoValue;
  isActive: YesNoValue;
  manufacturer: string;
  packer: string;
  itemWeight: string;
  includedComponents: string;
  occasion: string;
  description: string;
  elecSpecs: ElecSpecsState;
  totalStockElec: string;
}

interface ElecSpecsState {
  productList: string;
  productType: string;
  modelNumber: string;
  modelName: string;
  boxContents: string;
  ageRange: string;
  country: string;
  numberOfItems: string;
  globalTradeIdentificationNumber: string;
  importerContactInformation: string;
  manufacturerContactInformation: string;
  packerContactInformation: string;
  itemTypeName: string;
  warrantyDescription: string;
  headphonesEarPlacement: string;
  headphoneFormFactor: string;
  earpieceShape: string;
  controlType: string;
  controlMethod: string;
  batteryCharge: string;
  batteryAverage: string;
  impedanceUnitOfMeasure: string;
  noiseControl: string;
  frequencyRange: string;
  audioDriverType: string;
  audioDriverSize: string;
  headphoneJack: string;
  networkConnectivityTechnology: string;
  wirelessTechnologyType: string;
  bluetoothRange: string;
  bluetoothVersion: string;
  soundMode: string;
  outputPower: string;
  loudSpeakerFrequencyRange: string;
}

const EMPTY_ELEC_SPECS: ElecSpecsState = {
  productList: '',
  productType: '',
  modelNumber: '',
  modelName: '',
  boxContents: '',
  ageRange: '',
  country: '',
  numberOfItems: '',
  globalTradeIdentificationNumber: '',
  importerContactInformation: '',
  manufacturerContactInformation: '',
  packerContactInformation: '',
  itemTypeName: '',
  warrantyDescription: '',
  headphonesEarPlacement: '',
  headphoneFormFactor: '',
  earpieceShape: '',
  controlType: '',
  controlMethod: '',
  batteryCharge: '',
  batteryAverage: '',
  impedanceUnitOfMeasure: '',
  noiseControl: '',
  frequencyRange: '',
  audioDriverType: '',
  audioDriverSize: '',
  headphoneJack: '',
  networkConnectivityTechnology: '',
  wirelessTechnologyType: '',
  bluetoothRange: '',
  bluetoothVersion: '',
  soundMode: '',
  outputPower: '',
  loudSpeakerFrequencyRange: '',
};

const ELEC_SPEC_KEYS = Object.keys(EMPTY_ELEC_SPECS) as Array<keyof ElecSpecsState>;

const ELEC_AUDIO_DROPDOWN_FIELDS: Array<{
  key: keyof ElecSpecsState;
  optionKey: string;
  label: string;
  placeholder?: string;
}> = [
  { key: 'headphonesEarPlacement', optionKey: 'headphonesEarPlacement', label: 'Headphones Ear Placement' },
  { key: 'headphoneFormFactor', optionKey: 'headphoneFormFactor', label: 'Headphone Form Factor' },
  { key: 'earpieceShape', optionKey: 'earpieceShape', label: 'Ear piece Shape' },
  { key: 'controlType', optionKey: 'controlType', label: 'Control Type' },
  { key: 'controlMethod', optionKey: 'controlMethod', label: 'Control Method' },
  { key: 'batteryCharge', optionKey: 'batteryCharge', label: 'Battery Charge Time' },
  { key: 'batteryAverage', optionKey: 'batteryAverage', label: 'Battery Average' },
  { key: 'impedanceUnitOfMeasure', optionKey: 'impedanceUnitOfMeasure', label: 'Impedance Unit of Measure' },
  { key: 'noiseControl', optionKey: 'noiseControl', label: 'Noise Control' },
  { key: 'frequencyRange', optionKey: 'frequencyRange', label: 'Frequency Range' },
  { key: 'audioDriverType', optionKey: 'audioDriverType', label: 'Audio Driver Type' },
  { key: 'audioDriverSize', optionKey: 'audioDriverSize', label: 'Audio Driver Size' },
  { key: 'headphoneJack', optionKey: 'headphoneJack', label: 'Head phone Jack' },
  { key: 'networkConnectivityTechnology', optionKey: 'networkConnectivityTechnology', label: 'Network Connectivity Technology' },
  { key: 'wirelessTechnologyType', optionKey: 'wirelessTechnologyType', label: 'Wireless Technology Type' },
  { key: 'bluetoothRange', optionKey: 'bluetoothRange', label: 'Bluetooth Range' },
  { key: 'bluetoothVersion', optionKey: 'bluetoothVersion', label: 'Bluetooth Version' },
];

function extractElecSpecs(p: SellerProductSummary): ElecSpecsState {
  return {
    productList: p.productList ?? p.genericName ?? '',
    productType: p.productType ?? '',
    modelNumber: p.modelNumber ?? '',
    modelName: p.modelName ?? '',
    boxContents: p.boxContents ?? p.includedComponents ?? '',
    ageRange: p.ageRange ?? '',
    country: p.country ?? '',
    numberOfItems: p.numberOfItems ?? '',
    globalTradeIdentificationNumber: p.globalTradeIdentificationNumber ?? '',
    importerContactInformation: p.importerContactInformation ?? '',
    manufacturerContactInformation: p.manufacturerContactInformation ?? '',
    packerContactInformation: p.packerContactInformation ?? '',
    itemTypeName: p.itemTypeName ?? '',
    warrantyDescription: p.warrantyDescription ?? p.warranty ?? '',
    headphonesEarPlacement: p.headphonesEarPlacement ?? '',
    headphoneFormFactor: p.headphoneFormFactor ?? '',
    earpieceShape: p.earpieceShape ?? '',
    controlType: p.controlType ?? '',
    controlMethod: p.controlMethod ?? '',
    batteryCharge: p.batteryCharge ?? '',
    batteryAverage: p.batteryAverage ?? '',
    impedanceUnitOfMeasure: p.impedanceUnitOfMeasure ?? '',
    noiseControl: p.noiseControl ?? '',
    frequencyRange: p.frequencyRange ?? '',
    audioDriverType: p.audioDriverType ?? '',
    audioDriverSize: p.audioDriverSize ?? '',
    headphoneJack: p.headphoneJack ?? '',
    networkConnectivityTechnology: p.networkConnectivityTechnology ?? '',
    wirelessTechnologyType: p.wirelessTechnologyType ?? '',
    bluetoothRange: p.bluetoothRange ?? '',
    bluetoothVersion: p.bluetoothVersion ?? '',
    soundMode: p.soundMode ?? '',
    outputPower: p.outputPower ?? '',
    loudSpeakerFrequencyRange: p.loudSpeakerFrequencyRange ?? '',
  };
}

function emptyImageSlots(): SlotImageState[] {
  return [1, 2, 3, 4, 5].map((slot) => ({ slot }));
}

function emptySizeStock(): Record<SizeKey, string> {
  return { XS: '', S: '', M: '', L: '', XL: '', XXL: '', XXXL: '', XXXXL: '' };
}

function emptySizeFlags(): Record<SizeKey, YesNoValue> {
  return { XS: '', S: '', M: '', L: '', XL: '', XXL: '', XXXL: '', XXXXL: '' };
}

function normalizeYesNo(raw?: string | null): YesNoValue {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'yes') return 'Yes';
  if (s === 'no') return 'No';
  return '';
}

function parseSlotNumberFromUrl(url: string): number {
  const m = /\/images\/(\d+)(?:[?#]|$)/i.exec(String(url || ''));
  return m ? Number.parseInt(m[1], 10) : 0;
}

const lookupCache = new Map<string, PickerOption[]>();

interface PickerTarget {
  key: string;
  title: string;
  currentValue: string;
  options: PickerOption[];
  allowCustom?: boolean;
  onSelect: (val: string) => void;
}

const SectionCard: React.FC<{ title: string; subtitle?: string; badge?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  subtitle,
  badge,
  children,
}) => (
  <View style={styles.sectionCard}>
    <View style={styles.sectionHead}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
      </View>
      {badge}
    </View>
    {children}
  </View>
);

const FieldLabel: React.FC<{ label: string; required?: boolean; error?: string; rightHint?: string }> = ({
  label,
  required,
  error,
  rightHint,
}) => (
  <View style={styles.labelRow}>
    <Text style={styles.label}>
      {label}
      {required ? <Text style={styles.reqStar}> *</Text> : null}
    </Text>
    {rightHint ? <Text style={styles.hint}>{rightHint}</Text> : null}
    {error ? <Text style={styles.inlineErr}>{error}</Text> : null}
  </View>
);

const DropdownButton: React.FC<{
  value: string;
  placeholder?: string;
  onPress: () => void;
  hasError?: boolean;
}> = ({ value, placeholder = 'Select', onPress, hasError }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.selectBtn, hasError && styles.inputError]}
    activeOpacity={0.8}
  >
    <Text style={[styles.selectBtnText, !value && styles.placeholderText]} numberOfLines={1}>
      {value || placeholder}
    </Text>
    <Ionicons name="chevron-down" size={16} color={COLORS.textSecondary} />
  </TouchableOpacity>
);

const YesNoToggle: React.FC<{
  value: YesNoValue;
  allowClear?: boolean;
  onChange: (next: YesNoValue) => void;
}> = ({ value, allowClear = false, onChange }) => (
  <View style={styles.yesNoWrap}>
    {(['Yes', 'No'] as const).map((opt) => {
      const active = value === opt;
      return (
        <TouchableOpacity
          key={opt}
          onPress={() => onChange(active && allowClear ? '' : opt)}
          style={[
            styles.yesNoBtn,
            active && (opt === 'Yes' ? styles.yesActive : styles.noActive),
          ]}
        >
          <Text
            style={[
              styles.yesNoText,
              active && (opt === 'Yes' ? styles.yesText : styles.noText),
            ]}
          >
            {opt}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

export interface SellerProductFormProps {
  editingProduct?: SellerProductSummary | null;
  initialMode?: 'clothings' | 'electronics';
  embeddedInShell?: boolean;
  onModeChange?: (mode: 'clothings' | 'electronics') => void;
  onClose?: () => void;
  onSaved?: (categoryId: string, updatedItem?: SellerProductSummary) => void;
  onDeleted?: (categoryId: string) => void;
  onStatusChanged?: (categoryId: string, isActive: 'Yes' | 'No') => void;
}

export const SellerProductForm: React.FC<SellerProductFormProps> = ({
  editingProduct,
  initialMode = 'clothings',
  embeddedInShell = false,
  onModeChange,
  onClose,
  onSaved,
  onDeleted,
  onStatusChanged,
}) => {
  const isEdit = Boolean(editingProduct);
  const { isTablet, width } = useResponsiveLayout();
  const toast = useToast();
  const submitLock = useRef(false);

  const [segment, setSegment] = useState<CatalogSegment>(
    editingProduct?.segment || (initialMode === 'electronics' ? 'electronics' : 'womens')
  );
  const [selectedGenderSeg, setSelectedGenderSeg] = useState<ApparelSegment | ''>(
    editingProduct && editingProduct.segment && editingProduct.segment !== 'electronics'
      ? (editingProduct.segment as ApparelSegment)
      : ''
  );
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRetryTick, setDetailRetryTick] = useState(0);
  const snapshotRef = useRef<FormSnapshot | null>(null);

  // Apparel / shared classification fields matching website "Add your Clothings" screenshots (blank until user selects)
  const [gender, setGender] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [productName, setProductName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [material, setMaterial] = useState('');
  const [color, setColor] = useState('');
  const [sizeSummary, setSizeSummary] = useState('');
  const [sizeFlags, setSizeFlags] = useState<Record<SizeKey, YesNoValue>>(emptySizeFlags);
  const [stockBySize, setStockBySize] = useState<Record<SizeKey, string>>(emptySizeStock);
  const [pattern, setPattern] = useState('');
  const [styleName, setStyleName] = useState('');
  const [fitType, setFitType] = useState('');
  const [pantLength, setPantLength] = useState('');
  const [sleeveType, setSleeveType] = useState('');
  const [neckStyle, setNeckStyle] = useState('');
  const [closureType, setClosureType] = useState('');
  const [price, setPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [isAvailable, setIsAvailable] = useState<YesNoValue>('');
  const [isActive, setIsActive] = useState<YesNoValue>('');
  const [approvalStatus, setApprovalStatus] = useState<string>(editingProduct?.approvalStatus || 'Approved');
  const [rejectionReason, setRejectionReason] = useState<string | null>(editingProduct?.rejectionReason ?? null);
  const [approvalTableSupported, setApprovalTableSupported] = useState<boolean>(
    Boolean(editingProduct?.approvalTableSupported)
  );
  const [manufacturer, setManufacturer] = useState('');
  const [packer, setPacker] = useState('');
  const [itemWeight, setItemWeight] = useState('');
  const [includedComponents, setIncludedComponents] = useState('');
  const [occasion, setOccasion] = useState('');
  const [description, setDescription] = useState('');

  // Electronics-specific fields (blank until user enters/selects)
  const [elecSpecs, setElecSpecs] = useState<ElecSpecsState>(EMPTY_ELEC_SPECS);
  const [totalStockElec, setTotalStockElec] = useState('');

  const updateElecSpec = useCallback((key: keyof ElecSpecsState, val: string) => {
    setElecSpecs((prev) => ({ ...prev, [key]: val }));
  }, []);

  // Inline 5 image slots
  const [imageSlots, setImageSlots] = useState<SlotImageState[]>(emptyImageSlots);
  const [busySlot, setBusySlot] = useState<number | null>(null);

  // Lookups state
  const [lookups, setLookups] = useState<Record<string, PickerOption[]>>({});
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);

  // Submit / status state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [phase, setPhase] = useState<{ text: string; done: number; total: number } | null>(null);

  const isElectronics = segment === 'electronics';

  const computedFinalPrice = useMemo(() => {
    const p = Number(price);
    const d = discount.trim() === '' ? 0 : Number(discount);
    if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(d) || d < 0 || d > 95) {
      return '';
    }
    return String(Math.round(p * (1 - d / 100) * 100) / 100);
  }, [price, discount]);

  const totalApparelStock = useMemo(
    () =>
      APPAREL_SIZE_KEYS.reduce((sum, s) => {
        const n = Number.parseInt(stockBySize[s.key] || '0', 10);
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0),
    [stockBySize]
  );

  const loadLookup = useCallback(async (type: string): Promise<PickerOption[]> => {
    if (lookupCache.has(type)) {
      return lookupCache.get(type)!;
    }
    try {
      const res = await sellerLookupApi.getLookups(type);
      const opts = (res.items || [])
        .map((it) => ({ label: String(it.label || '').trim(), count: it.count }))
        .filter((o) => o.label.length > 0);
      if (opts.length) lookupCache.set(type, opts);
      return opts;
    } catch {
      return [];
    }
  }, []);

  const [activeTab, setActiveTab] = useState<FormTabId>('basics');

  useEffect(() => {
    if (isEdit) return;
    if (initialMode === 'electronics') {
      setSegment('electronics');
      setActiveTab('basics');
    } else if (segment === 'electronics') {
      setSegment('womens');
      setActiveTab('basics');
    }
  }, [initialMode, isEdit]);

  useEffect(() => {
    let live = true;
    const baseKeys = ['material', 'color', 'pattern', 'style', 'fittype', 'length', 'sleevetype', 'neckstyle', 'closuretype'];
    if (isElectronics) {
      Promise.all([loadLookup('color'), sellerLookupApi.getElectronicsFields().catch(() => ({}))])
        .then(([colorOpts, elecFields]) => {
          if (!live) return;
          setLookups((prev) => {
            const next: Record<string, PickerOption[]> = { ...prev, color: colorOpts };
            for (const [fieldKey, opts] of Object.entries(elecFields)) {
              next[`elec:${fieldKey}`] = opts;
            }
            return next;
          });
        })
        .catch(() => undefined);
      return () => {
        live = false;
      };
    }

    const segKeys = [`categories-${segment}`, `active-categories-${segment}`, `size-${segment}`];
    Promise.all(
      [...baseKeys, ...segKeys].map(async (k) => {
        const opts = await loadLookup(k);
        return [k, opts] as const;
      })
    ).then((pairs) => {
      if (!live) return;
      setLookups((prev) => {
        const next = { ...prev };
        for (const [k, opts] of pairs) {
          next[k] = opts;
        }
        return next;
      });
    });
    return () => {
      live = false;
    };
  }, [segment, isElectronics, loadLookup]);

  const applyProductToForm = useCallback((p: SellerProductSummary, fallbackUrls?: string[]) => {
    const inferredSeg: CatalogSegment =
      p.segment ||
      (String(p.categoryId).toUpperCase().startsWith('EPID')
        ? 'electronics'
        : String(p.categoryId).toUpperCase().startsWith('MPID')
          ? 'mens'
          : String(p.categoryId).toUpperCase().startsWith('FKPID')
            ? 'girls'
            : String(p.categoryId).toUpperCase().startsWith('MKPID')
              ? 'boys'
              : 'womens');

    setSegment(inferredSeg);
    if (inferredSeg !== 'electronics') {
      setSelectedGenderSeg(inferredSeg as ApparelSegment);
    }

    const nextGender = p.gender ?? '';
    const nextCategoryName = p.categoryName || p.categoryType || '';
    const nextProductName = p.productName ?? '';
    const nextBrandName = p.brandName ?? '';
    const nextMaterial = p.material ?? '';
    const nextColor = p.color ?? '';
    const nextSizeSummary = p.size ?? '';
    const nextPattern = p.pattern ?? '';
    const nextStyleName = p.style ?? '';
    const nextFitType = p.fitType ?? '';
    const nextPantLength = p.pantLength ?? '';
    const nextSleeveType = p.sleeveType ?? '';
    const nextNeckStyle = p.neckStyle ?? '';
    const nextClosureType = p.closureType ?? '';
    const nextPrice = p.price > 0 ? String(p.price) : p.mrpPrice && p.mrpPrice > 0 ? String(p.mrpPrice) : '';
    const nextDiscount = p.discount !== undefined && p.discount !== null ? String(p.discount) : '';
    const nextIsAvailable = normalizeYesNo(p.isAvailable);
    const nextIsActive = normalizeYesNo(p.isActive);
    const nextManufacturer = p.manufacturer ?? '';
    const nextPacker = p.packer ?? '';
    const nextItemWeight = p.itemWeight ?? '';
    const nextIncludedComponents = p.includedComponents ?? '';
    const nextOccasion = p.genericName ?? '';
    const nextDescription = p.description ?? '';

    setGender(nextGender);
    setCategoryName(nextCategoryName);
    setProductName(nextProductName);
    setBrandName(nextBrandName);
    setMaterial(nextMaterial);
    setColor(nextColor);
    setSizeSummary(nextSizeSummary);
    setPattern(nextPattern);
    setStyleName(nextStyleName);
    setFitType(nextFitType);
    setPantLength(nextPantLength);
    setSleeveType(nextSleeveType);
    setNeckStyle(nextNeckStyle);
    setClosureType(nextClosureType);
    setPrice(nextPrice);
    setDiscount(nextDiscount);
    setIsAvailable(nextIsAvailable);
    setIsActive(nextIsActive);
    setApprovalStatus(p.approvalStatus || 'Approved');
    setRejectionReason(p.rejectionReason ?? null);
    setApprovalTableSupported(Boolean(p.approvalTableSupported));
    setManufacturer(nextManufacturer);
    setPacker(nextPacker);
    setItemWeight(nextItemWeight);
    setIncludedComponents(nextIncludedComponents);
    setOccasion(nextOccasion);
    setDescription(nextDescription);

    const nextStock = emptySizeStock();
    const nextFlags = emptySizeFlags();
    for (const { key } of APPAREL_SIZE_KEYS) {
      if (p.rawStockBySize && p.rawStockBySize[key] !== undefined) {
        nextStock[key] = p.rawStockBySize[key];
      } else if (p.stockBySize && p.stockBySize[key] !== undefined) {
        nextStock[key] = String(p.stockBySize[key]);
      }
      nextFlags[key] = normalizeYesNo(p.sizeFlags?.[key]);
    }
    setStockBySize(nextStock);
    setSizeFlags(nextFlags);

    // Electronics
    const nextElecSpecs = extractElecSpecs(p);
    const nextTotalStockElec = p.totalStock !== undefined && p.totalStock !== null ? String(p.totalStock) : '';

    setElecSpecs(nextElecSpecs);
    setTotalStockElec(nextTotalStockElec);

    snapshotRef.current = {
      segment: inferredSeg,
      gender: nextGender,
      categoryName: nextCategoryName,
      productName: nextProductName,
      brandName: nextBrandName,
      material: nextMaterial,
      color: nextColor,
      sizeSummary: nextSizeSummary,
      sizeFlags: { ...nextFlags },
      stockBySize: { ...nextStock },
      pattern: nextPattern,
      styleName: nextStyleName,
      fitType: nextFitType,
      pantLength: nextPantLength,
      sleeveType: nextSleeveType,
      neckStyle: nextNeckStyle,
      closureType: nextClosureType,
      price: nextPrice,
      discount: nextDiscount,
      isAvailable: nextIsAvailable,
      isActive: nextIsActive,
      manufacturer: nextManufacturer,
      packer: nextPacker,
      itemWeight: nextItemWeight,
      includedComponents: nextIncludedComponents,
      occasion: nextOccasion,
      description: nextDescription,
      elecSpecs: { ...nextElecSpecs },
      totalStockElec: nextTotalStockElec,
    };

    const slots = emptyImageSlots();
    const bust = Date.now();
    const setRemoteSlot = (slotNum: number, rawUrl?: string) => {
      if (!rawUrl || slotNum < 1 || slotNum > 5) return;
      const resolved = resolveMediaUrl(rawUrl) || rawUrl;
      slots[slotNum - 1].remoteUrl = `${resolved}${resolved.includes('?') ? '&' : '?'}v=${bust}`;
    };

    if (Array.isArray(p.imageSlots)) {
      for (const s of p.imageSlots) {
        setRemoteSlot(s.slot, s.imageUrl);
      }
    }
    if (Array.isArray(fallbackUrls)) {
      for (const u of fallbackUrls) {
        const sNum = parseSlotNumberFromUrl(u);
        if (sNum >= 1 && sNum <= 5 && !slots[sNum - 1].remoteUrl) {
          setRemoteSlot(sNum, u);
        }
      }
    }
    if (p.imageUrl && !slots[0].remoteUrl) {
      setRemoteSlot(1, p.imageUrl);
    }
    setImageSlots(slots);
    setErrors({});
  }, []);

  useEffect(() => {
    if (!editingProduct) {
      snapshotRef.current = null;
      setSegment(initialMode === 'electronics' ? 'electronics' : 'womens');
      setSelectedGenderSeg('');
      setGender('');
      setCategoryName('');
      setProductName('');
      setBrandName('');
      setMaterial('');
      setColor('');
      setSizeSummary('');
      setSizeFlags(emptySizeFlags());
      setStockBySize(emptySizeStock());
      setPattern('');
      setStyleName('');
      setFitType('');
      setPantLength('');
      setSleeveType('');
      setNeckStyle('');
      setClosureType('');
      setPrice('');
      setDiscount('');
      setIsAvailable('');
      setIsActive('');
      setApprovalStatus('Approved');
      setRejectionReason(null);
      setApprovalTableSupported(false);
      setManufacturer('');
      setPacker('');
      setItemWeight('');
      setIncludedComponents('');
      setOccasion('');
      setDescription('');
      setElecSpecs(EMPTY_ELEC_SPECS);
      setTotalStockElec('');
      setDetailError(null);
      setImageSlots(emptyImageSlots());
      setErrors({});
      return;
    }

    applyProductToForm(editingProduct);
    let active = true;
    setLoadingDetail(true);
    setDetailError(null);

    (async () => {
      try {
        const detail = await sellerApi.getProductDetail(editingProduct.categoryId);
        let extraImages: string[] | undefined;
        if (!detail.imageSlots || detail.imageSlots.length <= 1) {
          try {
            const pubRes = await apiClient.get(
              `/products/${encodeURIComponent(editingProduct.categoryId)}`
            );
            extraImages = pubRes.data?.data?.images;
          } catch {
            // Public fallback may be unavailable if product is deactivated
          }
        }
        if (active) applyProductToForm(detail, extraImages);
      } catch (err) {
        let fallbackLoaded = false;
        try {
          const pubRes = await apiClient.get(
            `/products/${encodeURIComponent(editingProduct.categoryId)}`
          );
          const pubImages: string[] | undefined = pubRes.data?.data?.images;
          if (active && Array.isArray(pubImages) && pubImages.length > 0) {
            applyProductToForm(editingProduct, pubImages);
            fallbackLoaded = true;
          }
        } catch {
          // Ignore secondary failure and report primary error below
        }
        if (active && !fallbackLoaded) {
          setDetailError((err as Error).message || 'Failed to load full product fields & images.');
        }
      } finally {
        if (active) setLoadingDetail(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [editingProduct, applyProductToForm, detailRetryTick]);

  const handleSelectGender = (opt: (typeof GENDER_OPTIONS)[number]) => {
    if (isEdit) return;
    setSelectedGenderSeg(opt.segment);
    setSegment(opt.segment);
    setGender(opt.genderVal);
  };

  const openLookupPicker = (
    key: string,
    title: string,
    currentValue: string,
    onSelect: (val: string) => void,
    allowCustom = true
  ) => {
    const opts = lookups[key] || [];
    setPickerTarget({
      key,
      title,
      currentValue,
      options: opts,
      allowCustom,
      onSelect,
    });
  };

  const pickImageForSlot = async (slotNum: number) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert('Permission Required', 'Allow photo library access to add product images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setImageSlots((prev) =>
      prev.map((s) =>
        s.slot === slotNum
          ? { ...s, localUri: asset.uri, mimeType: asset.mimeType || 'image/jpeg' }
          : s
      )
    );
  };

  const pickMultipleImages = async () => {
    const emptySlots = imageSlots.filter((s) => !s.localUri && !s.remoteUrl);
    if (emptySlots.length === 0) {
      showAlert('All 5 slots filled', 'Remove an image slot or tap a slot directly to replace it.');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showAlert('Permission Required', 'Allow photo library access to add product images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: emptySlots.length,
      quality: 0.85,
    });
    if (res.canceled || !res.assets.length) return;
    setImageSlots((prev) => {
      const next = [...prev];
      let assetIdx = 0;
      for (let i = 0; i < next.length && assetIdx < res.assets.length; i += 1) {
        if (!next[i].localUri && !next[i].remoteUrl) {
          const asset = res.assets[assetIdx++];
          next[i] = {
            ...next[i],
            localUri: asset.uri,
            mimeType: asset.mimeType || 'image/jpeg',
          };
        }
      }
      return next;
    });
  };

  const handleRemoveImageSlot = (slotItem: SlotImageState) => {
    if (slotItem.localUri) {
      setImageSlots((prev) =>
        prev.map((s) =>
          s.slot === slotItem.slot ? { ...s, localUri: undefined, mimeType: undefined } : s
        )
      );
      return;
    }
    if (!slotItem.remoteUrl || !editingProduct) return;

    showAlert(
      `Remove Image Slot ${slotItem.slot}?`,
      'This deletes the image from the product gallery.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Image',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusySlot(slotItem.slot);
              try {
                await sellerApi.removeImage(editingProduct.categoryId, slotItem.slot);
                setImageSlots((prev) =>
                  prev.map((s) => (s.slot === slotItem.slot ? { slot: s.slot } : s))
                );
                toast.success(`Removed image slot ${slotItem.slot}`);
              } catch (err) {
                showAlert('Remove Failed', (err as Error).message);
              } finally {
                setBusySlot(null);
              }
            })();
          },
        },
      ]
    );
  };

  const handleStockChange = (key: SizeKey, raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '');
    setStockBySize((prev) => ({ ...prev, [key]: clean }));
  };

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!isEdit && !isElectronics && !selectedGenderSeg) {
      e.gender = 'Select Gender.';
    }
    if (!categoryName.trim()) e.categoryName = 'Select or enter a category.';
    if (!productName.trim()) e.productName = 'Enter Product Name / Product List.';
    if (!isElectronics && productName.trim().length > 50) {
      e.productName = 'Apparel Product Name must be 50 characters or less.';
    }
    if (isEdit) {
      if (price.trim() !== '' && !(Number(price) > 0)) e.price = 'Enter MRP Price > 0.';
    } else {
      if (!(Number(price) > 0)) e.price = 'Enter MRP Price > 0.';
      if (!isAvailable) e.isAvailable = 'Select IsAvailable.';
    }
    const d = discount.trim() === '' ? 0 : Number(discount);
    if (discount.trim() !== '' && (!Number.isFinite(d) || d < 0 || d > 95)) {
      e.discount = 'Discount 0–95%.';
    }
    if (isElectronics && totalStockElec.trim() !== '') {
      const ts = Number(totalStockElec);
      if (!Number.isInteger(ts) || ts < 0) e.totalStockElec = 'Enter valid stock quantity.';
    }
    return e;
  };

  const handleSubmit = async () => {
    if (submitLock.current) return;
    const found = validate();
    setErrors(found);
    const errKeys = Object.keys(found);
    if (errKeys.length > 0) {
      setActiveTab(resolveErrorTab(errKeys[0], isElectronics));
      showAlert('Check Required Fields', Object.values(found)[0]);
      return;
    }

    const pendingUploads = imageSlots.filter((s) => Boolean(s.localUri));
    let targetCategoryId = editingProduct?.categoryId || '';

    if (isEdit && editingProduct) {
      const base = snapshotRef.current;
      const patch: Record<string, unknown> = {};
      const addIfChanged = (
        field: string,
        currVal: string,
        origVal: string,
        transform?: (v: string) => unknown
      ) => {
        if (currVal !== origVal) {
          patch[field] = transform ? transform(currVal) : currVal;
        }
      };

      if (base) {
        if (isElectronics) {
          addIfChanged('categoryType', categoryName.trim(), base.categoryName.trim());
          addIfChanged('productName', productName.trim(), base.productName.trim());
          addIfChanged('brandName', brandName.trim(), base.brandName.trim());
          addIfChanged('color', color.trim(), base.color.trim());
          addIfChanged('manufacturer', manufacturer.trim(), base.manufacturer.trim());
          addIfChanged('packer', packer.trim(), base.packer.trim());
          addIfChanged('itemWeight', itemWeight.trim(), base.itemWeight.trim());
          for (const key of ELEC_SPEC_KEYS) {
            addIfChanged(key, elecSpecs[key].trim(), base.elecSpecs[key].trim());
          }
          addIfChanged('mrpPrice', price.trim(), base.price.trim(), (v) => (v === '' ? '' : Number(v)));
          addIfChanged('discount', discount.trim(), base.discount.trim(), (v) => (v === '' ? '' : Number(v)));
          if (price.trim() !== base.price.trim() || discount.trim() !== base.discount.trim()) {
            if (computedFinalPrice) patch.finalPrice = Number(computedFinalPrice);
          }
          addIfChanged('isAvailable', isAvailable, base.isAvailable);
          addIfChanged('isActive', isActive, base.isActive);
          addIfChanged('totalStock', totalStockElec.trim(), base.totalStockElec.trim(), (v) =>
            v === '' ? '' : Number(v)
          );
          addIfChanged('description', description.trim(), base.description.trim());
        } else {
          addIfChanged('gender', gender.trim(), base.gender.trim());
          addIfChanged('categoryName', categoryName.trim(), base.categoryName.trim());
          addIfChanged('productName', productName.trim(), base.productName.trim());
          addIfChanged('brandName', brandName.trim(), base.brandName.trim());
          addIfChanged('material', material.trim(), base.material.trim());
          addIfChanged('color', color.trim(), base.color.trim());
          addIfChanged('sizeSummary', sizeSummary.trim(), base.sizeSummary.trim());
          addIfChanged('pattern', pattern.trim(), base.pattern.trim());
          addIfChanged('style', styleName.trim(), base.styleName.trim());
          addIfChanged('fitType', fitType.trim(), base.fitType.trim());
          addIfChanged('pantLength', pantLength.trim(), base.pantLength.trim());
          addIfChanged('sleeveType', sleeveType.trim(), base.sleeveType.trim());
          addIfChanged('neckStyle', neckStyle.trim(), base.neckStyle.trim());
          addIfChanged('closureType', closureType.trim(), base.closureType.trim());
          addIfChanged('price', price.trim(), base.price.trim(), (v) => (v === '' ? '' : Number(v)));
          addIfChanged('discount', discount.trim(), base.discount.trim(), (v) => (v === '' ? '' : Number(v)));
          if (price.trim() !== base.price.trim() || discount.trim() !== base.discount.trim()) {
            if (computedFinalPrice) patch.finalPrice = Number(computedFinalPrice);
          }
          addIfChanged('isAvailable', isAvailable, base.isAvailable);
          addIfChanged('isActive', isActive, base.isActive);
          addIfChanged('manufacturer', manufacturer.trim(), base.manufacturer.trim());
          addIfChanged('packer', packer.trim(), base.packer.trim());
          addIfChanged('itemWeight', itemWeight.trim(), base.itemWeight.trim());
          addIfChanged('includedComponents', includedComponents.trim(), base.includedComponents.trim());
          addIfChanged('genericName', occasion.trim(), base.occasion.trim());
          addIfChanged('description', description.trim(), base.description.trim());

          const changedStock: Record<string, string | number> = {};
          const changedFlags: Record<string, YesNoValue> = {};
          for (const { key } of APPAREL_SIZE_KEYS) {
            if (stockBySize[key] !== base.stockBySize[key]) {
              changedStock[key] =
                stockBySize[key] === '' ? '' : Number.parseInt(stockBySize[key], 10);
            }
            if (sizeFlags[key] !== base.sizeFlags[key]) {
              changedFlags[key] = sizeFlags[key];
            }
          }
          if (Object.keys(changedStock).length > 0) patch.stock = changedStock;
          if (Object.keys(changedFlags).length > 0) patch.sizeFlags = changedFlags;
        }
      }

      if (isEdit && approvalTableSupported && approvalStatus === 'Rejected') {
        patch.resubmit = true;
        patch.isActive = 'No';
      }

      if (Object.keys(patch).length === 0 && pendingUploads.length === 0) {
        toast.info('No changes made');
        onClose?.();
        return;
      }

      submitLock.current = true;
      setSubmitting(true);
      const hasPatch = Object.keys(patch).length > 0;
      setPhase({
        text: hasPatch ? 'Saving changes...' : 'Uploading images...',
        done: 0,
        total: (hasPatch ? 1 : 0) + pendingUploads.length,
      });

      try {
        let updatedDetail: SellerProductSummary | undefined;
        if (hasPatch) {
          updatedDetail = await sellerApi.updateProduct(editingProduct.categoryId, patch);
        }
        targetCategoryId = editingProduct.categoryId;

        for (let i = 0; i < pendingUploads.length; i += 1) {
          const item = pendingUploads[i];
          setPhase({
            text: `Uploading image ${i + 1} of ${pendingUploads.length}...`,
            done: (hasPatch ? 1 : 0) + i,
            total: (hasPatch ? 1 : 0) + pendingUploads.length,
          });
          await sellerApi.uploadImage(
            targetCategoryId,
            item.slot,
            item.localUri!,
            item.mimeType
          );
        }

        const refreshed = await sellerApi.getProductDetail(targetCategoryId).catch(() => updatedDetail);
        toast.success(
          approvalStatus === 'Rejected'
            ? `Resubmitted ${targetCategoryId} for Admin approval`
            : `Updated ${targetCategoryId}`
        );
        onSaved?.(targetCategoryId, refreshed);
        onClose?.();
      } catch (err) {
        showAlert('Save Failed', (err as Error).message);
      } finally {
        submitLock.current = false;
        setSubmitting(false);
        setPhase(null);
      }
      return;
    }

    const mrpVal = Number(price);
    const discVal = discount.trim() === '' ? '' : Number(discount);
    const finalVal = Number(computedFinalPrice || mrpVal);

    submitLock.current = true;
    setSubmitting(true);
    setPhase({
      text: 'Saving product...',
      done: 0,
      total: 1 + pendingUploads.length,
    });

    try {
      const stockPayload: Record<string, number | string> = {};
      const flagsPayload: Record<string, YesNoValue> = {};
      for (const { key } of APPAREL_SIZE_KEYS) {
        if (stockBySize[key] !== '') {
          const parsed = Number.parseInt(stockBySize[key], 10);
          if (Number.isFinite(parsed) && parsed >= 0) stockPayload[key] = parsed;
        }
        if (sizeFlags[key] !== '') {
          flagsPayload[key] = sizeFlags[key];
        }
      }

      const trimmedElecSpecs = Object.fromEntries(
        ELEC_SPEC_KEYS.map((k) => [k, elecSpecs[k].trim()])
      );

      const payload = isElectronics
        ? {
            segment: 'electronics',
            categoryType: categoryName.trim(),
            productName: productName.trim(),
            brandName: brandName.trim(),
            color: color.trim(),
            manufacturer: manufacturer.trim(),
            description: description.trim(),
            mrpPrice: mrpVal,
            discount: discVal,
            finalPrice: finalVal,
            isAvailable,
            isActive: isActive || 'No',
            totalStock: totalStockElec.trim() === '' ? '' : Number(totalStockElec),
            itemWeight: itemWeight.trim(),
            packer: packer.trim(),
            ...trimmedElecSpecs,
          }
        : {
            segment,
            categoryName: categoryName.trim(),
            productName: productName.trim(),
            brandName: brandName.trim(),
            material: material.trim(),
            color: color.trim(),
            sizeSummary: sizeSummary.trim(),
            pattern: pattern.trim(),
            style: styleName.trim(),
            price: mrpVal,
            discount: discVal,
            finalPrice: finalVal,
            isAvailable,
            isActive: isActive || 'No',
            description: description.trim(),
            gender: gender.trim(),
            fitType: fitType.trim(),
            pantLength: pantLength.trim(),
            sleeveType: sleeveType.trim(),
            neckStyle: neckStyle.trim(),
            closureType: closureType.trim(),
            manufacturer: manufacturer.trim(),
            packer: packer.trim(),
            itemWeight: itemWeight.trim(),
            includedComponents: includedComponents.trim(),
            genericName: occasion.trim(),
            sizeFlags: flagsPayload,
            stock: stockPayload,
          };

      const created = await sellerApi.createProduct(payload);
      targetCategoryId = created.categoryId;

      for (let i = 0; i < pendingUploads.length; i += 1) {
        const item = pendingUploads[i];
        setPhase({
          text: `Uploading image ${i + 1} of ${pendingUploads.length}...`,
          done: 1 + i,
          total: 1 + pendingUploads.length,
        });
        await sellerApi.uploadImage(
          targetCategoryId,
          item.slot,
          item.localUri!,
          item.mimeType
        );
      }

      toast.success(
        created.approvalStatus === 'Pending'
          ? `Submitted ${targetCategoryId} for Admin approval`
          : `Published ${targetCategoryId} with ${pendingUploads.length} image(s)`
      );
      setProductName('');
      setBrandName('');
      setColor('');
      setPrice('');
      setDiscount('');
      setDescription('');
      if (isElectronics) {
        setElecSpecs(EMPTY_ELEC_SPECS);
        setTotalStockElec('');
        setManufacturer('');
        setPacker('');
        setItemWeight('');
      }
      setImageSlots(emptyImageSlots());
      onSaved?.(targetCategoryId);
    } catch (err) {
      showAlert('Save Failed', (err as Error).message);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
      setPhase(null);
    }
  };

  const approvalLocked = isEdit && approvalTableSupported && approvalStatus !== 'Approved';
  const isRejectedProduct = isEdit && approvalTableSupported && approvalStatus === 'Rejected';

  const handleToggleActiveQuick = async () => {
    if (!editingProduct || submitting) return;
    if (approvalLocked) {
      showAlert(
        'Admin Approval Required',
        approvalStatus === 'Rejected'
          ? `Rejected: ${rejectionReason || 'Update details and resubmit for Admin approval.'}`
          : approvalStatus === 'Suspended'
            ? 'This product was suspended by Admin.'
            : 'This product is pending Admin approval and will activate after approval.'
      );
      return;
    }
    const nextStatus: 'Yes' | 'No' = isActive === 'Yes' ? 'No' : 'Yes';
    setSubmitting(true);
    try {
      await sellerApi.toggleProductStatus(editingProduct.categoryId, nextStatus);
      setIsActive(nextStatus);
      onStatusChanged?.(editingProduct.categoryId, nextStatus);
      toast.success(
        `${editingProduct.categoryId} marked ${nextStatus === 'Yes' ? 'Active' : 'Inactive'}`
      );
    } catch (err) {
      showAlert('Status Update Failed', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = () => {
    if (!editingProduct || submitting) return;
    showAlert(
      `Delete ${editingProduct.categoryId}?`,
      `Are you sure you want to delete "${editingProduct.productName}"? This removes it from your catalog and storefront.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Product',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setSubmitting(true);
              try {
                await sellerApi.deleteProduct(editingProduct.categoryId);
                toast.success(`Deleted ${editingProduct.categoryId}`);
                onDeleted?.(editingProduct.categoryId);
                onClose?.();
              } catch (err) {
                showAlert('Delete Failed', (err as Error).message);
              } finally {
                setSubmitting(false);
              }
            })();
          },
        },
      ]
    );
  };

  const elecCols = width >= 900 ? 3 : width >= 580 ? 2 : 1;
  const elecCellStyle =
    elecCols === 3 ? styles.elecCell3 : elecCols === 2 ? styles.elecCell2 : styles.elecCell1;

  const formTabs = isElectronics ? ELECTRONICS_FORM_TABS : APPAREL_FORM_TABS;
  const activeTabIndex = Math.max(
    0,
    formTabs.findIndex((t) => t.id === activeTab)
  );
  const currentTabId = formTabs[activeTabIndex]?.id || 'basics';
  const attachedImagesCount = imageSlots.filter((s) => Boolean(s.localUri || s.remoteUrl)).length;
  const errorTabSet = useMemo(() => {
    const set = new Set<FormTabId>();
    for (const key of Object.keys(errors)) {
      set.add(resolveErrorTab(key, isElectronics));
    }
    return set;
  }, [errors, isElectronics]);

  return (
    <SafeAreaView edges={embeddedInShell ? [] : ['top']} style={styles.root}>
      {/* Top App Header (shown in standalone/edit modal; embedded mode uses PortalShell topbar) */}
      {!embeddedInShell ? (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {onClose ? (
              <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={8}>
                <Ionicons name="arrow-back" size={22} color={COLORS.textInverse} />
              </TouchableOpacity>
            ) : null}
            <View>
              <Text style={styles.headerTitle}>
                {isEdit
                  ? isElectronics
                    ? 'Edit Electronics Product'
                    : 'Edit Product'
                  : isElectronics
                    ? 'List your Electronics Product'
                    : 'List your Product'}
              </Text>
              {isEdit && editingProduct ? (
                <Text style={styles.headerCode}>{editingProduct.categoryId}</Text>
              ) : (
                <Text style={styles.headerSub}>
                  {isElectronics ? 'Electronics & Images' : 'Add your Clothings & Images'}
                </Text>
              )}
            </View>
          </View>

          {isEdit ? (
            <View style={styles.headerActionsRow}>
              <TouchableOpacity
                onPress={() => setDetailRetryTick((t) => t + 1)}
                disabled={loadingDetail || submitting}
                style={styles.headerRefreshBtn}
                accessibilityLabel="Refresh approval status"
              >
                {loadingDetail ? (
                  <ActivityIndicator size="small" color={COLORS.textInverse} />
                ) : (
                  <Ionicons name="refresh-outline" size={18} color={COLORS.textInverse} />
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void handleToggleActiveQuick()} disabled={submitting}>
                <StatusChip
                  tone={
                    approvalLocked
                      ? approvalStatus === 'Pending'
                        ? 'warning'
                        : 'danger'
                      : isActive === 'Yes'
                        ? 'success'
                        : 'neutral'
                  }
                  label={
                    approvalLocked
                      ? approvalStatus === 'Pending'
                        ? 'Pending Approval'
                        : approvalStatus
                      : isActive === 'Yes'
                        ? 'Active'
                        : 'Deactive'
                  }
                  icon={
                    approvalLocked
                      ? approvalStatus === 'Pending'
                        ? 'time-outline'
                        : 'alert-circle-outline'
                      : isActive === 'Yes'
                        ? 'checkmark-circle'
                        : 'pause-circle-outline'
                  }
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {loadingDetail ? (
        <View style={styles.syncBanner}>
          <ActivityIndicator size="small" color={COLORS.navyPill} />
          <Text style={styles.syncText}>Loading full product fields & images...</Text>
        </View>
      ) : null}

      {detailError ? (
        <View style={styles.detailErrBanner}>
          <Ionicons name="warning-outline" size={16} color="#B45309" />
          <Text style={styles.detailErrText} numberOfLines={2}>
            Could not load full images/details ({detailError}).
          </Text>
          <TouchableOpacity
            onPress={() => setDetailRetryTick((t) => t + 1)}
            style={styles.detailRetryBtn}
          >
            <Text style={styles.detailRetryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            (isTablet || embeddedInShell) && styles.scrollWide,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {embeddedInShell ? (
            <View style={styles.shellTitleCard}>
              <Text style={styles.shellPageTitle}>
                {isElectronics ? 'List your Electronics Product' : 'List your Product'}
              </Text>
              <Text style={styles.shellPageSub}>
                Home &gt; Add Products &gt;{' '}
                <Text style={styles.shellPageSubActive}>
                  {isElectronics ? 'Add your Electronics' : 'Add your Clothings'}
                </Text>
              </Text>
            </View>
          ) : null}

          {isEdit && approvalLocked ? (
            <View
              style={[
                styles.approvalNoticeCard,
                approvalStatus === 'Pending'
                  ? styles.approvalNoticePending
                  : styles.approvalNoticeRejected,
              ]}
            >
              <Ionicons
                name={approvalStatus === 'Pending' ? 'time-outline' : 'alert-circle-outline'}
                size={18}
                color={approvalStatus === 'Pending' ? '#B45309' : '#B91C1C'}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.approvalNoticeTitle,
                    approvalStatus === 'Pending'
                      ? styles.approvalNoticeTitlePending
                      : styles.approvalNoticeTitleRejected,
                  ]}
                >
                  {approvalStatus === 'Pending'
                    ? 'Pending Admin Approval'
                    : approvalStatus === 'Suspended'
                      ? 'Suspended by Admin'
                      : 'Rejected by Admin'}
                </Text>
                <Text style={styles.approvalNoticeBody}>
                  {approvalStatus === 'Pending'
                    ? 'This product is saved and awaiting Admin review before appearing to customers.'
                    : approvalStatus === 'Suspended'
                      ? rejectionReason || 'Contact Admin for reactivation.'
                      : `${rejectionReason || 'Needs changes before going live.'} Update details or images and save to resubmit.`}
                </Text>
              </View>
            </View>
          ) : !isEdit ? (
            <View style={[styles.approvalNoticeCard, styles.approvalNoticeInfo]}>
              <Ionicons name="shield-checkmark-outline" size={17} color="#1D4ED8" />
              <Text style={styles.approvalNoticeInfoTxt}>
                New listings undergo Admin review before going live in the Customer storefront.
              </Text>
            </View>
          ) : null}

          {/* Product Type Switcher in Create Mode */}
          {!isEdit ? (
            <View style={styles.typeSwitch}>
              <TouchableOpacity
                onPress={() => {
                  setSegment('womens');
                  setSelectedGenderSeg('');
                  setGender('');
                  setActiveTab('basics');
                  onModeChange?.('clothings');
                }}
                style={[styles.typeTab, !isElectronics && styles.typeTabActive]}
              >
                <Ionicons
                  name="shirt-outline"
                  size={16}
                  color={!isElectronics ? COLORS.brandYellow : COLORS.textPrimary}
                />
                <Text style={[styles.typeTabText, !isElectronics && styles.typeTabTextActive]}>
                  Add your Clothings
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setSegment('electronics');
                  setActiveTab('basics');
                  onModeChange?.('electronics');
                }}
                style={[styles.typeTab, isElectronics && styles.typeTabActive]}
              >
                <Ionicons
                  name="headset-outline"
                  size={16}
                  color={isElectronics ? COLORS.brandYellow : COLORS.textPrimary}
                />
                <Text style={[styles.typeTabText, isElectronics && styles.typeTabTextActive]}>
                  Add your Electronics
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Section Tabs Navigation */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sectionTabsBar}
          >
            {formTabs.map((tab) => {
              const active = tab.id === currentTabId;
              const hasErr = errorTabSet.has(tab.id);
              const badgeText = tab.id === 'images' && attachedImagesCount > 0 ? `${attachedImagesCount}` : '';
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  activeOpacity={0.85}
                  style={[styles.sectionTabBtn, active && styles.sectionTabBtnActive]}
                >
                  <Ionicons
                    name={tab.icon}
                    size={15}
                    color={active ? COLORS.brandYellow : COLORS.textSecondary}
                  />
                  <Text style={[styles.sectionTabTxt, active && styles.sectionTabTxtActive]}>
                    {tab.label}
                  </Text>
                  {badgeText ? (
                    <View style={[styles.tabCountBadge, active && styles.tabCountBadgeActive]}>
                      <Text style={[styles.tabCountTxt, active && styles.tabCountTxtActive]}>
                        {badgeText}
                      </Text>
                    </View>
                  ) : null}
                  {hasErr ? <View style={styles.tabErrDot} /> : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Section 1: Basics */}
          {currentTabId === 'basics' ? (
            <SectionCard
              title={isElectronics ? '1. Product Classification & Identity' : '1. Classification & Brand'}
              subtitle={
                isElectronics
                  ? 'Category, Product List, Type, Model & Box Contents'
                  : 'Gender, Category, Product List and Brand'
              }
            >
            {!isElectronics ? (
              <>
                <FieldLabel label="Gender" required error={errors.gender} />
                {isEdit ? (
                  <View style={styles.lockedPill}>
                    <Text style={styles.lockedText}>{gender || segment.toUpperCase()} ({segment.toUpperCase()})</Text>
                  </View>
                ) : (
                  <View style={styles.chipWrap}>
                    {GENDER_OPTIONS.map((g) => {
                      const active = selectedGenderSeg === g.segment;
                      return (
                        <PressableScale
                          key={g.segment}
                          haptic="selection"
                          onPress={() => handleSelectGender(g)}
                          style={[styles.segChip, active && styles.segChipActive]}
                        >
                          <Text style={[styles.segChipText, active && styles.segChipTextActive]}>
                            {g.label}
                          </Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                )}

                <FieldLabel label="Category" required error={errors.categoryName} />
                <DropdownButton
                  value={categoryName}
                  placeholder="Select"
                  hasError={Boolean(errors.categoryName)}
                  onPress={() =>
                    openLookupPicker(
                      `categories-${segment}`,
                      'Category',
                      categoryName,
                      (val) => setCategoryName(val)
                    )
                  }
                />

                <FieldLabel
                  label="Product List"
                  required
                  error={errors.productName}
                  rightHint={`${productName.length}/50`}
                />
                <View style={styles.comboRow}>
                  <TextInput
                    value={productName}
                    onChangeText={setProductName}
                    maxLength={50}
                    placeholder="Type or pick from Product List"
                    style={[styles.input, { flex: 1 }, errors.productName && styles.inputError]}
                  />
                  <TouchableOpacity
                    onPress={() =>
                      openLookupPicker(
                        `active-categories-${segment}`,
                        'Product List',
                        productName,
                        (val) => setProductName(val.slice(0, 50))
                      )
                    }
                    style={styles.pickMiniBtn}
                  >
                    <Ionicons name="list-outline" size={18} color={COLORS.navyPill} />
                  </TouchableOpacity>
                </View>

                <FieldLabel label="Brand Name" required error={errors.brandName} />
                <TextInput
                  value={brandName}
                  onChangeText={setBrandName}
                  maxLength={50}
                  placeholder="Enter Brand Name"
                  style={[styles.input, errors.brandName && styles.inputError]}
                />
              </>
            ) : (
              <View style={styles.elecGrid}>
                <View style={elecCellStyle}>
                  <FieldLabel label="Category" required error={errors.categoryName} />
                  <DropdownButton
                    value={categoryName}
                    placeholder="Select Category"
                    hasError={Boolean(errors.categoryName)}
                    onPress={() =>
                      openLookupPicker(
                        'elec:categoryType',
                        'Category',
                        categoryName,
                        (val) => setCategoryName(val)
                      )
                    }
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Product List" />
                  <DropdownButton
                    value={elecSpecs.productList}
                    placeholder="Select Product"
                    onPress={() =>
                      openLookupPicker(
                        'elec:productList',
                        'Product List',
                        elecSpecs.productList,
                        (val) => updateElecSpec('productList', val.slice(0, 50))
                      )
                    }
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Product Type" />
                  <DropdownButton
                    value={elecSpecs.productType}
                    placeholder="Select Product Type"
                    onPress={() =>
                      openLookupPicker(
                        'elec:productType',
                        'Product Type',
                        elecSpecs.productType,
                        (val) => updateElecSpec('productType', val.slice(0, 50))
                      )
                    }
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Product Name" required error={errors.productName} />
                  <TextInput
                    value={productName}
                    onChangeText={setProductName}
                    maxLength={200}
                    placeholder="Enter Product Name"
                    style={[styles.input, errors.productName && styles.inputError]}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Brand Name" />
                  <TextInput
                    value={brandName}
                    onChangeText={setBrandName}
                    maxLength={200}
                    placeholder="Enter Brand Name"
                    style={styles.input}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Color" />
                  <DropdownButton
                    value={color}
                    placeholder="Select Color"
                    onPress={() => openLookupPicker('color', 'Color', color, setColor)}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Model Number" />
                  <TextInput
                    value={elecSpecs.modelNumber}
                    onChangeText={(v) => updateElecSpec('modelNumber', v)}
                    maxLength={100}
                    placeholder=""
                    style={styles.input}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Model Name" />
                  <TextInput
                    value={elecSpecs.modelName}
                    onChangeText={(v) => updateElecSpec('modelName', v)}
                    maxLength={200}
                    placeholder=""
                    style={styles.input}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Box Contents" />
                  <TextInput
                    value={elecSpecs.boxContents}
                    onChangeText={(v) => updateElecSpec('boxContents', v)}
                    maxLength={1000}
                    placeholder=""
                    style={styles.input}
                  />
                </View>
              </View>
            )}
          </SectionCard>
          ) : null}

          {/* Section 2: Inline Product Images (Add, Replace, Remove - No separate page) */}
          {currentTabId === 'images' ? (
          <SectionCard
            title="2. Product Images"
            subtitle="Tap a slot to add/replace or tap × to remove (up to 5 photos)"
            badge={
              <TouchableOpacity onPress={() => void pickMultipleImages()} style={styles.quickAddImgsBtn}>
                <Ionicons name="images-outline" size={15} color={COLORS.charcoalDark} />
                <Text style={styles.quickAddImgsText}>Quick Add</Text>
              </TouchableOpacity>
            }
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imgSlotsRow}>
              {imageSlots.map((slotItem) => {
                const displayUri = slotItem.localUri || slotItem.remoteUrl;
                const isBusy = busySlot === slotItem.slot;
                return (
                  <View key={slotItem.slot} style={styles.slotCard}>
                    <TouchableOpacity
                      onPress={() => void pickImageForSlot(slotItem.slot)}
                      disabled={isBusy}
                      style={styles.slotImgTouch}
                      activeOpacity={0.85}
                    >
                      {isBusy ? (
                        <ActivityIndicator color={COLORS.charcoalDark} />
                      ) : displayUri ? (
                        <Image source={{ uri: displayUri }} style={styles.slotPreview} resizeMode="contain" />
                      ) : (
                        <View style={styles.slotEmpty}>
                          <Ionicons name="camera-outline" size={24} color={COLORS.textSecondary} />
                          <Text style={styles.slotAddLabel}>
                            {slotItem.slot === 1 ? 'Main' : `Slot ${slotItem.slot}`}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>

                    {displayUri && !isBusy ? (
                      <TouchableOpacity
                        onPress={() => handleRemoveImageSlot(slotItem)}
                        style={styles.removeBadge}
                        hitSlop={6}
                        accessibilityLabel={`Remove image slot ${slotItem.slot}`}
                      >
                        <Ionicons name="close" size={13} color={COLORS.textInverse} />
                      </TouchableOpacity>
                    ) : null}

                    <Text style={styles.slotCaption}>
                      {slotItem.slot === 1 ? 'Slot 1 (Cover)' : `Slot ${slotItem.slot}`}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </SectionCard>
          ) : null}

          {/* Section 3 & 4: Apparel Fabric / Sizes OR Electronics Origin / Specs */}
          {!isElectronics && currentTabId === 'fabric' ? (
              <SectionCard title="3. Fabric, Color & Design">
                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Material" />
                    <DropdownButton
                      value={material}
                      placeholder="Select Material"
                      onPress={() =>
                        openLookupPicker('material', 'Material', material, setMaterial)
                      }
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Color" />
                    <DropdownButton
                      value={color}
                      placeholder="Select Color"
                      onPress={() => openLookupPicker('color', 'Color', color, setColor)}
                    />
                  </View>
                </View>

                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Pattern" />
                    <DropdownButton
                      value={pattern}
                      placeholder="Select Pattern"
                      onPress={() =>
                        openLookupPicker('pattern', 'Pattern', pattern, setPattern)
                      }
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Style" />
                    <DropdownButton
                      value={styleName}
                      placeholder="Select Style"
                      onPress={() =>
                        openLookupPicker('style', 'Style', styleName, setStyleName)
                      }
                    />
                  </View>
                </View>

                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Fit Type" />
                    <DropdownButton
                      value={fitType}
                      placeholder="Select Fit Type"
                      onPress={() =>
                        openLookupPicker('fittype', 'Fit Type', fitType, setFitType)
                      }
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Pant Length" />
                    <DropdownButton
                      value={pantLength}
                      placeholder="Select Pant Length"
                      onPress={() =>
                        openLookupPicker('length', 'Pant Length', pantLength, setPantLength)
                      }
                    />
                  </View>
                </View>

                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Sleeve type" />
                    <DropdownButton
                      value={sleeveType}
                      placeholder="Select Sleeve Type"
                      onPress={() =>
                        openLookupPicker('sleevetype', 'Sleeve Type', sleeveType, setSleeveType)
                      }
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Neck style" />
                    <DropdownButton
                      value={neckStyle}
                      placeholder="Select Neck Style"
                      onPress={() =>
                        openLookupPicker('neckstyle', 'Neck Style', neckStyle, setNeckStyle)
                      }
                    />
                  </View>
                </View>

                <FieldLabel label="Closure type" />
                <DropdownButton
                  value={closureType}
                  placeholder="Select Closure Type"
                  onPress={() =>
                    openLookupPicker('closuretype', 'Closure Type', closureType, setClosureType)
                  }
                />
              </SectionCard>
          ) : null}

          {!isElectronics && currentTabId === 'sizes' ? (
              <SectionCard
                title="4. Size & Stock Quantities"
                subtitle="Choose Yes/No per size and enter stock counts"
                badge={<StatusChip tone="info" compact label={`Total Stock: ${totalApparelStock}`} />}
              >
                <FieldLabel label="Size (Summary)" />
                <DropdownButton
                  value={sizeSummary}
                  placeholder="Select Size Summary"
                  onPress={() =>
                    openLookupPicker(
                      `size-${segment}`,
                      'Size Summary',
                      sizeSummary,
                      setSizeSummary
                    )
                  }
                />

                <View style={styles.sizesGrid}>
                  {APPAREL_SIZE_KEYS.map(({ key, label }) => (
                    <View key={key} style={styles.sizeStockCard}>
                      <View style={styles.sizeCardHead}>
                        <Text style={styles.sizeTitle}>Size({label})</Text>
                        <YesNoToggle
                          value={sizeFlags[key]}
                          allowClear
                          onChange={(next) =>
                            setSizeFlags((prev) => ({ ...prev, [key]: next }))
                          }
                        />
                      </View>
                      <Text style={styles.stockMicroLabel}>Stock Quantity ({label})</Text>
                      <TextInput
                        value={stockBySize[key]}
                        onChangeText={(txt) => handleStockChange(key, txt)}
                        keyboardType="number-pad"
                        placeholder=""
                        style={styles.stockInput}
                      />
                    </View>
                  ))}
                </View>
              </SectionCard>
          ) : null}

          {isElectronics && currentTabId === 'origin' ? (
              <SectionCard
                title="3. Origin, Manufacturer & Compliance"
                subtitle="Age range, country, GTIN, contact details & warranty"
              >
                <View style={styles.elecGrid}>
                  <View style={elecCellStyle}>
                    <FieldLabel label="Age Range Description" />
                    <DropdownButton
                      value={elecSpecs.ageRange}
                      placeholder="Select"
                      onPress={() =>
                        openLookupPicker(
                          'elec:ageRange',
                          'Age Range Description',
                          elecSpecs.ageRange,
                          (v) => updateElecSpec('ageRange', v.slice(0, 50))
                        )
                      }
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Country" />
                    <DropdownButton
                      value={elecSpecs.country}
                      placeholder="Select Country"
                      onPress={() =>
                        openLookupPicker(
                          'elec:country',
                          'Country',
                          elecSpecs.country,
                          (v) => updateElecSpec('country', v.slice(0, 100))
                        )
                      }
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Number of Items" />
                    <TextInput
                      value={elecSpecs.numberOfItems}
                      onChangeText={(v) => updateElecSpec('numberOfItems', v.replace(/[^0-9]/g, ''))}
                      keyboardType="number-pad"
                      maxLength={10}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Global Trade Identification Number" />
                    <TextInput
                      value={elecSpecs.globalTradeIdentificationNumber}
                      onChangeText={(v) => updateElecSpec('globalTradeIdentificationNumber', v)}
                      maxLength={100}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Manufacturer" />
                    <TextInput
                      value={manufacturer}
                      onChangeText={setManufacturer}
                      maxLength={200}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Importer Contact Information" />
                    <TextInput
                      value={elecSpecs.importerContactInformation}
                      onChangeText={(v) => updateElecSpec('importerContactInformation', v)}
                      maxLength={300}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Manufacturer Contact Information" />
                    <TextInput
                      value={elecSpecs.manufacturerContactInformation}
                      onChangeText={(v) => updateElecSpec('manufacturerContactInformation', v)}
                      maxLength={300}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Packer Contact Information" />
                    <TextInput
                      value={elecSpecs.packerContactInformation}
                      onChangeText={(v) => updateElecSpec('packerContactInformation', v)}
                      maxLength={300}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Item Type Name" />
                    <TextInput
                      value={elecSpecs.itemTypeName}
                      onChangeText={(v) => updateElecSpec('itemTypeName', v)}
                      maxLength={200}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Warranty Description" />
                    <TextInput
                      value={elecSpecs.warrantyDescription}
                      onChangeText={(v) => updateElecSpec('warrantyDescription', v)}
                      maxLength={300}
                      style={styles.input}
                    />
                  </View>
                </View>
              </SectionCard>
          ) : null}

          {isElectronics && currentTabId === 'specs' ? (
              <SectionCard
                title="4. Audio, Battery & Connectivity Specifications"
                subtitle="Pick existing database values or type a custom specification"
              >
                <View style={styles.elecGrid}>
                  {ELEC_AUDIO_DROPDOWN_FIELDS.map((field) => (
                    <View key={field.key} style={elecCellStyle}>
                      <FieldLabel label={field.label} />
                      <DropdownButton
                        value={elecSpecs[field.key]}
                        placeholder={field.placeholder || 'Select'}
                        onPress={() =>
                          openLookupPicker(
                            `elec:${field.optionKey}`,
                            field.label,
                            elecSpecs[field.key],
                            (val) => updateElecSpec(field.key, val)
                          )
                        }
                      />
                    </View>
                  ))}

                  <View style={elecCellStyle}>
                    <FieldLabel label="Sound Mode (Speakers)" />
                    <TextInput
                      value={elecSpecs.soundMode}
                      onChangeText={(v) => updateElecSpec('soundMode', v)}
                      maxLength={50}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="Output Power (Speakers)" />
                    <TextInput
                      value={elecSpecs.outputPower}
                      onChangeText={(v) => updateElecSpec('outputPower', v)}
                      maxLength={50}
                      style={styles.input}
                    />
                  </View>

                  <View style={elecCellStyle}>
                    <FieldLabel label="LoudSpeaker Frequency Range" />
                    <TextInput
                      value={elecSpecs.loudSpeakerFrequencyRange}
                      onChangeText={(v) => updateElecSpec('loudSpeakerFrequencyRange', v)}
                      maxLength={50}
                      style={styles.input}
                    />
                  </View>
                </View>
              </SectionCard>
          ) : null}

          {/* Section 5 & 6: Pricing / Packaging */}
          {isElectronics && currentTabId === 'pricing' ? (
            <SectionCard title="5. Pricing, Inventory & Description">
              <View style={styles.elecGrid}>
                <View style={elecCellStyle}>
                  <FieldLabel label="MRP Price" required error={errors.price} />
                  <TextInput
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="decimal-pad"
                    placeholder=""
                    style={[styles.input, errors.price && styles.inputError]}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Discount" error={errors.discount} />
                  <TextInput
                    value={discount}
                    onChangeText={setDiscount}
                    keyboardType="decimal-pad"
                    placeholder=""
                    style={[styles.input, errors.discount && styles.inputError]}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Final Price" />
                  <View style={styles.finalReadonlyBox}>
                    <Text style={styles.finalReadonlyText}>
                      {computedFinalPrice ? formatInr(computedFinalPrice) : ''}
                    </Text>
                  </View>
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="IsAvailable" required={!isEdit} error={errors.isAvailable} />
                  <YesNoToggle value={isAvailable} onChange={setIsAvailable} />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="IsActive" rightHint={approvalLocked ? 'Admin Review' : 'Optional on Submit'} />
                  {approvalLocked ? (
                    <View style={styles.lockedPill}>
                      <Text style={styles.lockedText}>{approvalStatus} (Hidden until Approved)</Text>
                    </View>
                  ) : (
                    <YesNoToggle value={isActive} allowClear={!isEdit} onChange={setIsActive} />
                  )}
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Packer" />
                  <TextInput
                    value={packer}
                    onChangeText={setPacker}
                    maxLength={50}
                    style={styles.input}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Item Weight" />
                  <TextInput
                    value={itemWeight}
                    onChangeText={setItemWeight}
                    maxLength={10}
                    style={styles.input}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel label="Total Stock" error={errors.totalStockElec} />
                  <TextInput
                    value={totalStockElec}
                    onChangeText={(txt) => setTotalStockElec(txt.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    style={[styles.input, errors.totalStockElec && styles.inputError]}
                  />
                </View>

                <View style={elecCellStyle}>
                  <FieldLabel
                    label="Description"
                    error={errors.description}
                    rightHint={`${description.length}/1500`}
                  />
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={4}
                    maxLength={1500}
                    placeholder="Write clear product details..."
                    style={[styles.input, styles.textArea, errors.description && styles.inputError]}
                  />
                </View>
              </View>
            </SectionCard>
          ) : null}

          {!isElectronics && currentTabId === 'pricing' ? (
              <SectionCard title="5. Pricing & Availability">
                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Price (MRP ₹)" required error={errors.price} />
                    <TextInput
                      value={price}
                      onChangeText={setPrice}
                      keyboardType="decimal-pad"
                      placeholder=""
                      style={[styles.input, errors.price && styles.inputError]}
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Discount (%)" error={errors.discount} />
                    <TextInput
                      value={discount}
                      onChangeText={setDiscount}
                      keyboardType="decimal-pad"
                      placeholder=""
                      style={[styles.input, errors.discount && styles.inputError]}
                    />
                  </View>
                </View>

                <FieldLabel label="FinalPrice (Auto Calculated)" />
                <View style={styles.finalReadonlyBox}>
                  <Text style={styles.finalReadonlyText}>
                    {computedFinalPrice ? formatInr(computedFinalPrice) : ''}
                  </Text>
                </View>

                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="IsAvailable" required={!isEdit} error={errors.isAvailable} />
                    <YesNoToggle value={isAvailable} onChange={setIsAvailable} />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="IsActive" rightHint={approvalLocked ? 'Admin Review' : 'Optional on Submit'} />
                    {approvalLocked ? (
                      <View style={styles.lockedPill}>
                        <Text style={styles.lockedText}>{approvalStatus} (Hidden until Approved)</Text>
                      </View>
                    ) : (
                      <YesNoToggle value={isActive} allowClear={!isEdit} onChange={setIsActive} />
                    )}
                  </View>
                </View>
              </SectionCard>
          ) : null}

          {!isElectronics && currentTabId === 'packaging' ? (
              <SectionCard title="6. Packaging, Occasion & Description">
                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Manufacturer" />
                    <TextInput
                      value={manufacturer}
                      onChangeText={setManufacturer}
                      maxLength={50}
                      placeholder=""
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Packer" />
                    <TextInput
                      value={packer}
                      onChangeText={setPacker}
                      maxLength={30}
                      placeholder=""
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.twoCol}>
                  <View style={styles.colHalf}>
                    <FieldLabel label="ItemWeight" />
                    <TextInput
                      value={itemWeight}
                      onChangeText={setItemWeight}
                      maxLength={30}
                      placeholder=""
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.colHalf}>
                    <FieldLabel label="Included Components" />
                    <TextInput
                      value={includedComponents}
                      onChangeText={setIncludedComponents}
                      maxLength={30}
                      placeholder=""
                      style={styles.input}
                    />
                  </View>
                </View>

                <FieldLabel label="Occasion" rightHint={`${occasion.length}/30`} />
                <TextInput
                  value={occasion}
                  onChangeText={setOccasion}
                  maxLength={30}
                  placeholder=""
                  style={styles.input}
                />

                <FieldLabel
                  label="Description"
                  error={errors.description}
                  rightHint={`${description.length}/1000`}
                />
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                  maxLength={1000}
                  placeholder="Write clear product details..."
                  style={[styles.input, styles.textArea, errors.description && styles.inputError]}
                />
              </SectionCard>
          ) : null}

          {phase ? <ProgressBar done={phase.done} total={phase.total} label={phase.text} /> : null}

          <View style={styles.tabFooterNav}>
            <View style={styles.stepNavGroup}>
              {activeTabIndex > 0 ? (
                <TouchableOpacity
                  onPress={() => setActiveTab(formTabs[activeTabIndex - 1].id)}
                  style={styles.stepNavBtn}
                >
                  <Ionicons name="arrow-back" size={16} color="#1E293B" />
                  <Text style={styles.stepNavBtnTxt}>Previous</Text>
                </TouchableOpacity>
              ) : null}
              {activeTabIndex < formTabs.length - 1 ? (
                <TouchableOpacity
                  onPress={() => setActiveTab(formTabs[activeTabIndex + 1].id)}
                  style={[styles.stepNavBtn, styles.stepNavNextBtn]}
                >
                  <Text style={styles.stepNavNextTxt}>Next</Text>
                  <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              ) : null}
            </View>

            <PressableScale
              onPress={() => void handleSubmit()}
              disabled={submitting}
              haptic="medium"
              style={[
                styles.saveBtn,
                styles.saveBtnInline,
                submitting && styles.disabledBtn,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.charcoalDark} />
              ) : (
                <>
                  <Ionicons
                    name={isEdit ? 'save-outline' : 'checkmark-circle-outline'}
                    size={16}
                    color={COLORS.charcoalDark}
                  />
                  <Text style={styles.saveText}>
                    {isEdit
                      ? isRejectedProduct
                        ? 'Save & Resubmit'
                        : 'Save Changes'
                      : 'Submit Product'}
                  </Text>
                </>
              )}
            </PressableScale>
          </View>

          {isEdit ? (
            <PressableScale
              onPress={handleDeleteProduct}
              disabled={submitting}
              haptic="light"
              style={styles.deleteBtn}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.dangerRed} />
              <Text style={styles.deleteText}>Delete Product</Text>
            </PressableScale>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {pickerTarget ? (
        <SelectPickerModal
          visible
          title={pickerTarget.title}
          options={pickerTarget.options}
          selectedValue={pickerTarget.currentValue}
          allowCustom={pickerTarget.allowCustom}
          onSelect={pickerTarget.onSelect}
          onClose={() => setPickerTarget(null)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.charcoalDark,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: COLORS.textInverse, fontSize: 17, fontWeight: '800' },
  headerCode: { color: COLORS.brandYellow, fontSize: 12, fontWeight: '700', marginTop: 1 },
  headerSub: { color: '#D1D5DB', fontSize: 11.5, marginTop: 1 },
  headerActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerRefreshBtn: {
    minWidth: 34,
    minHeight: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBanner: {
    backgroundColor: '#EFF6FF',
    borderBottomWidth: 1,
    borderBottomColor: '#BFDBFE',
    paddingVertical: 8,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncText: { fontSize: 12, fontWeight: '700', color: COLORS.navyPill },
  detailErrBanner: {
    backgroundColor: '#FFFBEB',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingVertical: 8,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailErrText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#92400E' },
  detailRetryBtn: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  detailRetryText: { fontSize: 11.5, fontWeight: '800', color: '#92400E' },
  scroll: { padding: SPACING.md, gap: 14, paddingBottom: 40 },
  scrollWide: { maxWidth: 1120, width: '100%', alignSelf: 'center' },
  sectionTabsBar: { gap: 8, paddingVertical: 2 },
  sectionTabBtn: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTabBtnActive: {
    backgroundColor: COLORS.charcoalDark,
    borderColor: COLORS.charcoalDark,
  },
  sectionTabTxt: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary },
  sectionTabTxtActive: { color: COLORS.brandYellow, fontWeight: '800' },
  tabCountBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountBadgeActive: { backgroundColor: COLORS.brandYellow },
  tabCountTxt: { fontSize: 10.5, fontWeight: '800', color: '#0F172A' },
  tabCountTxtActive: { color: COLORS.charcoalDark },
  tabErrDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.dangerRed,
  },
  tabFooterNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  stepNavGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNavBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepNavBtnTxt: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  stepNavNextBtn: {
    backgroundColor: COLORS.charcoalDark,
    borderColor: COLORS.charcoalDark,
  },
  stepNavNextTxt: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  saveBtnInline: { flexGrow: 0, flexShrink: 0, paddingHorizontal: 18 },
  shellTitleCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
  },
  shellPageTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  shellPageSub: { fontSize: 12.5, color: '#64748B', marginTop: 3 },
  shellPageSubActive: { color: '#2563EB', fontWeight: '700' },
  elecGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2 },
  elecCell3: { width: '31.5%', flexGrow: 1, minWidth: 210 },
  elecCell2: { width: '48%', flexGrow: 1, minWidth: 200 },
  elecCell1: { width: '100%' },
  saveBtnWide: { alignSelf: 'flex-end', minWidth: 200, paddingHorizontal: 28 },
  typeSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 6,
  },
  typeTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  typeTabActive: { backgroundColor: COLORS.charcoalDark },
  typeTabText: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  typeTabTextActive: { color: COLORS.brandYellow },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  sectionSub: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 2 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 10,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  label: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  reqStar: { color: COLORS.dealRed },
  hint: { fontSize: 11, color: COLORS.textSecondary },
  inlineErr: { fontSize: 11, color: COLORS.dangerRed, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segChip: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  segChipActive: { backgroundColor: COLORS.charcoalDark, borderColor: COLORS.charcoalDark },
  segChipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  segChipTextActive: { color: COLORS.brandYellow },
  lockedPill: {
    minHeight: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  lockedText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  selectBtn: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectBtnText: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  placeholderText: { color: '#9CA3AF' },
  comboRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickMiniBtn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  inputError: { borderColor: COLORS.dangerRed },
  textArea: { minHeight: 92, textAlignVertical: 'top' },
  twoCol: { flexDirection: 'row', gap: 10 },
  colHalf: { flex: 1 },
  quickAddImgsBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  quickAddImgsText: { fontSize: 12, fontWeight: '800', color: COLORS.charcoalDark },
  imgSlotsRow: { gap: 10, paddingVertical: 6 },
  slotCard: { width: 88, alignItems: 'center', position: 'relative' },
  slotImgTouch: {
    width: 84,
    height: 92,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotPreview: { width: '100%', height: '100%' },
  slotEmpty: { alignItems: 'center', gap: 4 },
  slotAddLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  removeBadge: {
    position: 'absolute',
    top: -5,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.dealRed,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  slotCaption: { fontSize: 10.5, fontWeight: '600', color: COLORS.textSecondary, marginTop: 4 },
  sizesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  sizeStockCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 6,
  },
  sizeCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sizeTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.textPrimary },
  yesNoWrap: {
    flexDirection: 'row',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
  },
  yesNoBtn: { minWidth: 38, minHeight: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  yesActive: { backgroundColor: COLORS.successGreen },
  noActive: { backgroundColor: '#6B7280' },
  yesNoText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textPrimary },
  yesText: { color: COLORS.textInverse },
  noText: { color: COLORS.textInverse },
  stockMicroLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  stockInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  finalReadonlyBox: {
    minHeight: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: '#E5E7EB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  finalReadonlyText: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  actionRow: { marginTop: 6 },
  saveBtn: {
    minHeight: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
    borderWidth: 1,
    borderColor: '#D97706',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  saveText: { fontSize: 13.5, fontWeight: '800', color: COLORS.charcoalDark, letterSpacing: 0.2 },
  disabledBtn: { opacity: 0.55 },
  deleteBtn: {
    minHeight: 40,
    alignSelf: 'flex-start',
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteText: { fontSize: 13, fontWeight: '800', color: COLORS.dangerRed },
  approvalNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  approvalNoticePending: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  approvalNoticeRejected: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  approvalNoticeInfo: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', alignItems: 'center' },
  approvalNoticeTitle: { fontSize: 12.5, fontWeight: '800' },
  approvalNoticeTitlePending: { color: '#92400E' },
  approvalNoticeTitleRejected: { color: '#991B1B' },
  approvalNoticeBody: { fontSize: 11.5, color: '#334155', marginTop: 2, lineHeight: 16 },
  approvalNoticeInfoTxt: { flex: 1, fontSize: 11.5, fontWeight: '600', color: '#1E40AF' },
});
