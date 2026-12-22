import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SmartProductImage } from '../common/SmartProductImage';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import type { SellerProductSummary, SellerSegmentFilter } from '../../types/api.types';
import { formatInr } from '../../utils/currency';
import { AmazonFilterModal, type SellerFilterSection } from './AmazonFilterModal';
import { PaginationBar } from './PaginationBar';

export interface CategoryTabDef {
  id: SellerSegmentFilter;
  label: string;
  heading: string;
  count: number;
}

interface SellerActiveProductsSectionProps {
  selectedCategory: SellerSegmentFilter;
  categories: CategoryTabDef[];
  items: SellerProductSummary[];
  totalRecords: number;
  pageIndex: number;
  pageSize: number;
  pageSizeOptions?: number[];
  stockStatus?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'stock_asc';
  loading: boolean;
  busyProductId?: string | null;
  activeDateFilter?: string | null;
  searchQuery: string;
  activeSearchQuery?: string | null;
  onSelectCategory: (seg: SellerSegmentFilter) => void;
  onChangePage: (nextPage: number) => void;
  onChangePageSize?: (nextSize: number) => void;
  onChangeStockStatus?: (next: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock') => void;
  onChangeSortBy?: (next: 'newest' | 'price_asc' | 'price_desc' | 'stock_asc') => void;
  onChangeSearch: (nextQuery: string, immediate?: boolean) => void;
  onClearDateFilter?: () => void;
  onClearAllFilters?: () => void;
  onToggleProductStatus?: (item: SellerProductSummary) => void;
}

interface TableColumnDef {
  key: string;
  label: string;
  width: number;
}

const APPAREL_COLUMNS: TableColumnDef[] = [
  { key: 'image', label: 'Image', width: 64 },
  { key: 'categoryName', label: 'CategoryName', width: 112 },
  { key: 'categoryId', label: 'CategoryID', width: 105 },
  { key: 'productName', label: 'ProductName', width: 155 },
  { key: 'brandName', label: 'BrandName', width: 140 },
  { key: 'material', label: 'Material', width: 105 },
  { key: 'color', label: 'Color', width: 88 },
  { key: 'size', label: 'Size', width: 78 },
  { key: 'pattern', label: 'Pattern', width: 92 },
  { key: 'style', label: 'Style', width: 105 },
  { key: 'price', label: 'Price', width: 78 },
  { key: 'discount', label: 'Discount', width: 74 },
  { key: 'finalPrice', label: 'FinalPrice', width: 86 },
  { key: 'isAvailable', label: 'IsAvailable', width: 86 },
  { key: 'dateAdded', label: 'DateAdded', width: 150 },
  { key: 'description', label: 'Description', width: 185 },
  { key: 'isActive', label: 'IsActive', width: 72 },
  { key: 'gender', label: 'Gender', width: 76 },
  { key: 'fitType', label: 'FitType', width: 92 },
  { key: 'pantLength', label: 'PantLength', width: 90 },
  { key: 'sleeveType', label: 'Sleevetype', width: 100 },
  { key: 'neckStyle', label: 'Neckstyle', width: 100 },
  { key: 'closureType', label: 'Closuretype', width: 100 },
  { key: 'productId', label: 'ProductID', width: 145 },
  { key: 'ownerEmail', label: 'OwnerEmailId', width: 155 },
  { key: 'manufacturer', label: 'Manufacturer', width: 135 },
  { key: 'packer', label: 'Packer', width: 135 },
  { key: 'itemWeight', label: 'ItemWeight', width: 86 },
  { key: 'includedComponents', label: 'IncludedComponents', width: 150 },
  { key: 'genericName', label: 'GenericName', width: 105 },
  { key: 'rank', label: 'Rank', width: 64 },
  { key: 'xsFlag', label: 'XSSize', width: 64 },
  { key: 'sFlag', label: 'SSize', width: 64 },
  { key: 'mFlag', label: 'MSize', width: 64 },
  { key: 'lFlag', label: 'LSize', width: 64 },
  { key: 'xlFlag', label: 'XLSize', width: 64 },
  { key: 'xxlFlag', label: 'XXLSize', width: 68 },
  { key: 'xxxlFlag', label: 'XXXLSize', width: 74 },
  { key: 'xxxxlFlag', label: 'XXXXLSize', width: 82 },
  { key: 'stockXs', label: 'Stock XS', width: 72 },
  { key: 'stockS', label: 'Stock S', width: 72 },
  { key: 'stockM', label: 'Stock M', width: 72 },
  { key: 'stockL', label: 'Stock L', width: 72 },
  { key: 'stockXl', label: 'Stock XL', width: 74 },
  { key: 'stockXxl', label: 'Stock XXL', width: 80 },
  { key: 'stockXxxl', label: 'Stock XXXL', width: 88 },
  { key: 'stockXxxxl', label: 'Stock XXXXL', width: 96 },
  { key: 'totalStock', label: 'TotalStock', width: 84 },
  { key: 'action', label: 'Actions', width: 205 },
];

const ELECTRONICS_COLUMNS: TableColumnDef[] = [
  { key: 'image', label: 'Image', width: 68 },
  { key: 'createdDate', label: 'CreatedDate', width: 155 },
  { key: 'categoryId', label: 'CategoryID', width: 102 },
  { key: 'categoryType', label: 'CategoryType', width: 112 },
  { key: 'productName', label: 'ProductName', width: 170 },
  { key: 'brandName', label: 'BrandName', width: 102 },
  { key: 'color', label: 'Color', width: 84 },
  { key: 'modelNumber', label: 'ModelNumber', width: 115 },
  { key: 'modelName', label: 'ModelName', width: 120 },
  { key: 'boxContents', label: 'BoxContents', width: 185 },
  { key: 'ageRange', label: 'AgeRange', width: 92 },
  { key: 'country', label: 'Country', width: 86 },
  { key: 'numberOfItems', label: 'NumberofItems', width: 115 },
  { key: 'globalTradeIdentificationNumber', label: 'GlobalTradeIdentificationNumber', width: 220 },
  { key: 'manufacturer', label: 'Manufacturer', width: 115 },
  { key: 'importerContactInformation', label: 'ImporterContactInformation', width: 185 },
  { key: 'manufacturerContactInformation', label: 'ManufacturerContactInformation', width: 205 },
  { key: 'packerContactInformation', label: 'PackerContactInformation', width: 185 },
  { key: 'itemTypeName', label: 'ItemTypeName', width: 125 },
  { key: 'warrantyDescription', label: 'WarrantyDescription', width: 150 },
  { key: 'headphonesEarPlacement', label: 'HeadphonesEarPlacement', width: 175 },
  { key: 'headphoneFormFactor', label: 'HeadphoneFormFactor', width: 165 },
  { key: 'earpieceShape', label: 'EarpieceShape', width: 125 },
  { key: 'controlType', label: 'ControlType', width: 120 },
  { key: 'controlMethod', label: 'ControlMethod', width: 125 },
  { key: 'batteryCharge', label: 'BatteryCharge', width: 115 },
  { key: 'batteryAverage', label: 'BatteryAverage', width: 120 },
  { key: 'impedanceUnitOfMeasure', label: 'ImpedanceUnitofMeasure', width: 175 },
  { key: 'noiseControl', label: 'NoiseControl', width: 110 },
  { key: 'frequencyRange', label: 'FrequencyRange', width: 135 },
  { key: 'audioDriverType', label: 'AudioDriverType', width: 140 },
  { key: 'audioDriverSize', label: 'AudioDriverSize', width: 135 },
  { key: 'headphoneJack', label: 'HeadphoneJack', width: 125 },
  { key: 'networkConnectivityTechnology', label: 'NetworkConnectivityTechnology', width: 210 },
  { key: 'wirelessTechnologyType', label: 'WirelessTechnologyType', width: 175 },
  { key: 'bluetoothRange', label: 'BluetoothRange', width: 125 },
  { key: 'bluetoothVersion', label: 'BluetoothVersion', width: 130 },
  { key: 'description', label: 'Description', width: 210 },
  { key: 'mrpPrice', label: 'MRPPrice', width: 92 },
  { key: 'finalPrice', label: 'FinalPrice', width: 92 },
  { key: 'discount', label: 'Discount', width: 82 },
  { key: 'isAvailable', label: 'IsAvailable', width: 92 },
  { key: 'normalizeProductName', label: 'NormalizeProductName', width: 165 },
  { key: 'totalStock', label: 'TotalStock', width: 92 },
  { key: 'isActive', label: 'IsActive', width: 78 },
  { key: 'packer', label: 'Packer', width: 165 },
  { key: 'itemWeight', label: 'ItemWeight', width: 100 },
  { key: 'ownerEmail', label: 'OwnerEmailID', width: 165 },
  { key: 'productList', label: 'ProductList', width: 120 },
  { key: 'productType', label: 'ProductType', width: 165 },
  { key: 'soundMode', label: 'SoundMode', width: 150 },
  { key: 'outputPower', label: 'OutputPower', width: 110 },
  { key: 'loudSpeakerFrequencyRange', label: 'LoudSpeakerFrequencyRange', width: 195 },
  { key: 'action', label: 'Actions', width: 205 },
];

const ALL_CATEGORIES_COLUMNS: TableColumnDef[] = [
  { key: 'image', label: 'Image', width: 64 },
  { key: 'segment', label: 'Category', width: 96 },
  { key: 'categoryName', label: 'Type', width: 112 },
  { key: 'categoryId', label: 'CategoryID', width: 104 },
  { key: 'productName', label: 'ProductName', width: 170 },
  { key: 'brandName', label: 'BrandName', width: 130 },
  { key: 'color', label: 'Color', width: 88 },
  { key: 'modelOrSize', label: 'Model / Size', width: 125 },
  { key: 'price', label: 'Price / MRP', width: 90 },
  { key: 'discount', label: 'Discount', width: 76 },
  { key: 'finalPrice', label: 'FinalPrice', width: 90 },
  { key: 'totalStock', label: 'TotalStock', width: 86 },
  { key: 'dateAdded', label: 'DateAdded', width: 152 },
  { key: 'isAvailable', label: 'IsAvailable', width: 88 },
  { key: 'isActive', label: 'IsActive', width: 74 },
  { key: 'ownerEmail', label: 'OwnerEmail', width: 160 },
  { key: 'action', label: 'Actions', width: 205 },
];

export const SellerActiveProductsSection: React.FC<SellerActiveProductsSectionProps> = ({
  selectedCategory,
  categories,
  items,
  totalRecords,
  pageIndex,
  pageSize,
  pageSizeOptions,
  stockStatus = 'all',
  sortBy = 'newest',
  loading,
  busyProductId,
  activeDateFilter,
  searchQuery,
  activeSearchQuery,
  onSelectCategory,
  onChangePage,
  onChangePageSize,
  onChangeStockStatus,
  onChangeSortBy,
  onChangeSearch,
  onClearDateFilter,
  onClearAllFilters,
  onToggleProductStatus,
}) => {
  const { isTablet, height } = useResponsiveLayout();
  const [viewMode, setViewMode] = useState<'auto' | 'table' | 'cards'>('table');
  const [detailItem, setDetailItem] = useState<SellerProductSummary | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const tableMaxHeight = Math.min(460, Math.max(240, Math.round(height * 0.52)));

  const filterSections = useMemo<SellerFilterSection[]>(() => {
    const secs: SellerFilterSection[] = [
      {
        key: 'category',
        title: 'Category',
        value: selectedCategory,
        options: categories.map((cat) => ({
          id: cat.id,
          label: cat.label,
          count: cat.count,
        })),
      },
    ];
    if (onChangeStockStatus) {
      secs.push({
        key: 'stockStatus',
        title: 'Stock Status',
        value: stockStatus,
        options: [
          { id: 'all', label: 'All Stock' },
          { id: 'in_stock', label: 'In Stock' },
          { id: 'low_stock', label: 'Low Stock (1–5)' },
          { id: 'out_of_stock', label: 'Out of Stock' },
        ],
      });
    }
    if (onChangeSortBy) {
      secs.push({
        key: 'sortBy',
        title: 'Sort Products By',
        value: sortBy,
        options: [
          { id: 'newest', label: 'Newest First' },
          { id: 'price_asc', label: 'Price: Low to High' },
          { id: 'price_desc', label: 'Price: High to Low' },
          { id: 'stock_asc', label: 'Stock: Low to High' },
        ],
      });
    }
    return secs;
  }, [selectedCategory, categories, stockStatus, sortBy, onChangeStockStatus, onChangeSortBy]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (stockStatus !== 'all' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0);

  const effectiveView: 'table' | 'cards' =
    viewMode === 'auto' ? (isTablet ? 'table' : 'cards') : viewMode;

  const activeCategoryDef =
    categories.find((c) => c.id === selectedCategory) || categories[0];

  const activeColumns = useMemo<TableColumnDef[]>(() => {
    if (selectedCategory === 'electronics') return ELECTRONICS_COLUMNS;
    if (selectedCategory === 'all') return ALL_CATEGORIES_COLUMNS;
    return APPAREL_COLUMNS;
  }, [selectedCategory]);

  const renderInlineActions = (item: SellerProductSummary) => {
    const isItemActive = String(item.isActive || '').trim().toLowerCase() === 'yes';
    const disabled = busyProductId === item.categoryId;
    return (
      <View style={styles.inlineActionGroup}>
        {onToggleProductStatus ? (
          <TouchableOpacity
            onPress={() => onToggleProductStatus(item)}
            disabled={disabled}
            style={[
              styles.deactivateBtn,
              !isItemActive && styles.miniActivateBtn,
            ]}
          >
            <Text style={styles.deactivateBtnText}>
              {isItemActive ? 'Deactive' : 'Active'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderCellText = (item: SellerProductSummary, colKey: string): string => {
    switch (colKey) {
      case 'segment':
        return (item.segment || selectedCategory).toUpperCase();
      case 'categoryName':
        return item.categoryName || '-';
      case 'categoryType':
        return item.categoryType || item.categoryName || '-';
      case 'categoryId':
        return item.categoryId;
      case 'productName':
        return item.productName || '-';
      case 'brandName':
        return item.brandName || '-';
      case 'material':
        return item.material || '-';
      case 'color':
        return item.color || '-';
      case 'size':
        return item.size || '-';
      case 'modelOrSize':
        return item.segment === 'electronics'
          ? [item.modelName, item.modelNumber].filter((v) => v && v !== 'Nill').join(' · ') ||
              item.productList ||
              'STD'
          : item.size || '-';
      case 'pattern':
        return item.pattern || '-';
      case 'style':
        return item.style || '-';
      case 'price':
      case 'mrpPrice':
        return `₹ ${Math.round(colKey === 'mrpPrice' ? (item.mrpPrice ?? item.price) : item.price)}`;
      case 'discount':
        return `${Math.round(item.discount)}`;
      case 'finalPrice':
        return `₹ ${Math.round(item.finalPrice)}`;
      case 'isAvailable':
        return item.isAvailable || '-';
      case 'dateAdded':
        return item.dateAdded || '-';
      case 'createdDate':
        return item.createdDate || item.dateAdded || '-';
      case 'description':
        return item.description || '-';
      case 'isActive':
        return item.isActive || 'Yes';
      case 'gender':
        return item.gender || (item.segment === 'electronics' ? 'All' : '-');
      case 'fitType':
        return item.fitType || '-';
      case 'pantLength':
        return item.pantLength || '-';
      case 'sleeveType':
        return item.sleeveType || '-';
      case 'neckStyle':
        return item.neckStyle || '-';
      case 'closureType':
        return item.closureType || '-';
      case 'productId':
        return item.productId || item.categoryId;
      case 'ownerEmail':
        return item.ownerEmail || '-';
      case 'manufacturer':
        return item.manufacturer || '-';
      case 'packer':
        return item.packer || '-';
      case 'itemWeight':
        return item.itemWeight || '-';
      case 'includedComponents':
        return item.includedComponents || '-';
      case 'genericName':
        return item.genericName || '-';
      case 'rank':
        return item.rank || '-';
      case 'modelNumber':
        return item.modelNumber || '-';
      case 'modelName':
        return item.modelName || '-';
      case 'boxContents':
        return item.boxContents || '-';
      case 'ageRange':
        return item.ageRange || '-';
      case 'country':
        return item.country || '-';
      case 'numberOfItems':
        return item.numberOfItems || '-';
      case 'globalTradeIdentificationNumber':
        return item.globalTradeIdentificationNumber || '-';
      case 'importerContactInformation':
        return item.importerContactInformation || '-';
      case 'manufacturerContactInformation':
        return item.manufacturerContactInformation || '-';
      case 'packerContactInformation':
        return item.packerContactInformation || '-';
      case 'itemTypeName':
        return item.itemTypeName || '-';
      case 'warrantyDescription':
        return item.warrantyDescription || item.warranty || '-';
      case 'headphonesEarPlacement':
        return item.headphonesEarPlacement || '-';
      case 'headphoneFormFactor':
        return item.headphoneFormFactor || '-';
      case 'earpieceShape':
        return item.earpieceShape || '-';
      case 'controlType':
        return item.controlType || '-';
      case 'controlMethod':
        return item.controlMethod || '-';
      case 'batteryCharge':
        return item.batteryCharge || '-';
      case 'batteryAverage':
        return item.batteryAverage || '-';
      case 'impedanceUnitOfMeasure':
        return item.impedanceUnitOfMeasure || '-';
      case 'noiseControl':
        return item.noiseControl || '-';
      case 'frequencyRange':
        return item.frequencyRange || '-';
      case 'audioDriverType':
        return item.audioDriverType || '-';
      case 'audioDriverSize':
        return item.audioDriverSize || '-';
      case 'headphoneJack':
        return item.headphoneJack || '-';
      case 'networkConnectivityTechnology':
        return item.networkConnectivityTechnology || '-';
      case 'wirelessTechnologyType':
        return item.wirelessTechnologyType || '-';
      case 'bluetoothRange':
        return item.bluetoothRange || '-';
      case 'bluetoothVersion':
        return item.bluetoothVersion || '-';
      case 'normalizeProductName':
        return item.normalizeProductName || '-';
      case 'productList':
        return item.productList || '-';
      case 'productType':
        return item.productType || '-';
      case 'soundMode':
        return item.soundMode || '-';
      case 'outputPower':
        return item.outputPower || '-';
      case 'loudSpeakerFrequencyRange':
        return item.loudSpeakerFrequencyRange || '-';
      case 'xsFlag':
        return item.sizeFlags?.XS || '';
      case 'sFlag':
        return item.sizeFlags?.S || '';
      case 'mFlag':
        return item.sizeFlags?.M || '';
      case 'lFlag':
        return item.sizeFlags?.L || '';
      case 'xlFlag':
        return item.sizeFlags?.XL || '';
      case 'xxlFlag':
        return item.sizeFlags?.XXL || '';
      case 'xxxlFlag':
        return item.sizeFlags?.XXXL || '';
      case 'xxxxlFlag':
        return item.sizeFlags?.XXXXL || '';
      case 'stockXs':
        return item.stockBySize ? String(item.stockBySize.XS) : '-';
      case 'stockS':
        return item.stockBySize ? String(item.stockBySize.S) : '-';
      case 'stockM':
        return item.stockBySize ? String(item.stockBySize.M) : '-';
      case 'stockL':
        return item.stockBySize ? String(item.stockBySize.L) : '-';
      case 'stockXl':
        return item.stockBySize ? String(item.stockBySize.XL) : '-';
      case 'stockXxl':
        return item.stockBySize ? String(item.stockBySize.XXL) : '-';
      case 'stockXxxl':
        return item.stockBySize ? String(item.stockBySize.XXXL) : '-';
      case 'stockXxxxl':
        return item.stockBySize ? String(item.stockBySize.XXXXL) : '-';
      case 'totalStock':
        return String(item.totalStock ?? 0);
      default:
        return '';
    }
  };

  return (
    <View style={styles.sectionCard}>
      {/* Title & View Controls */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>
            {activeCategoryDef.heading} ({totalRecords})
          </Text>
          {activeDateFilter || activeSearchQuery ? (
            <View style={styles.dateBadgeRow}>
              {activeDateFilter ? (
                <View style={styles.dateFilterBadge}>
                  <Ionicons name="calendar-outline" size={13} color="#1D4ED8" />
                  <Text style={styles.dateFilterBadgeText}>
                    Date: {activeDateFilter}
                  </Text>
                  {onClearDateFilter ? (
                    <TouchableOpacity onPress={onClearDateFilter}>
                      <Ionicons name="close-circle" size={15} color="#1D4ED8" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
              {activeSearchQuery ? (
                <View style={styles.dateFilterBadge}>
                  <Ionicons name="search-outline" size={13} color="#1D4ED8" />
                  <Text style={styles.dateFilterBadgeText}>
                    Search: &quot;{activeSearchQuery}&quot;
                  </Text>
                  <TouchableOpacity onPress={() => onChangeSearch('', true)}>
                    <Ionicons name="close-circle" size={15} color="#1D4ED8" />
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.viewSwitch}>
          <TouchableOpacity
            onPress={() => setViewMode('table')}
            style={[styles.viewBtn, effectiveView === 'table' && styles.viewBtnActive]}
          >
            <Ionicons
              name="grid-outline"
              size={15}
              color={effectiveView === 'table' ? '#FFFFFF' : '#475569'}
            />
            <Text style={[styles.viewBtnText, effectiveView === 'table' && styles.viewBtnTextActive]}>
              Table
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setViewMode('cards')}
            style={[styles.viewBtn, effectiveView === 'cards' && styles.viewBtnActive]}
          >
            <Ionicons
              name="list-outline"
              size={15}
              color={effectiveView === 'cards' ? '#FFFFFF' : '#475569'}
            />
            <Text style={[styles.viewBtnText, effectiveView === 'cards' && styles.viewBtnTextActive]}>
              Cards
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Compact Amazon-Style Search + Single Filter Button */}
      <View style={styles.amazonToolbar}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={16} color="#64748B" />
          <TextInput
            value={searchQuery}
            onChangeText={(txt) => onChangeSearch(txt, false)}
            onSubmitEditing={() => onChangeSearch(searchQuery, true)}
            returnKeyType="search"
            placeholder="Search CategoryID, ProductName, Brand, Model, Color..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => onChangeSearch('', true)}>
              <Ionicons name="close-circle" size={17} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={() => setFilterOpen(true)}
          style={[
            styles.amazonFilterBtn,
            activeFilterCount > 0 && styles.amazonFilterBtnActive,
          ]}
          activeOpacity={0.85}
        >
          <Ionicons
            name="options-outline"
            size={16}
            color={activeFilterCount > 0 ? '#0F766E' : '#0F172A'}
          />
          <Text
            style={[
              styles.amazonFilterTxt,
              activeFilterCount > 0 && styles.amazonFilterTxtActive,
            ]}
          >
            Filters
          </Text>
          {activeFilterCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeTxt}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      {activeFilterCount > 0 ? (
        <View style={styles.dateBadgeRow}>
          {selectedCategory !== 'all' ? (
            <TouchableOpacity onPress={() => onSelectCategory('all')} style={styles.dateFilterBadge}>
              <Text style={styles.dateFilterBadgeText}>Category: {activeCategoryDef.label}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {stockStatus !== 'all' && onChangeStockStatus ? (
            <TouchableOpacity onPress={() => onChangeStockStatus('all')} style={styles.dateFilterBadge}>
              <Text style={styles.dateFilterBadgeText}>Stock: {stockStatus.replace('_', ' ')}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
          {sortBy !== 'newest' && onChangeSortBy ? (
            <TouchableOpacity onPress={() => onChangeSortBy('newest')} style={styles.dateFilterBadge}>
              <Text style={styles.dateFilterBadgeText}>Sort: {sortBy.replace('_', ' ')}</Text>
              <Ionicons name="close-circle" size={14} color="#1D4ED8" />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <AmazonFilterModal
        visible={filterOpen}
        title="Filter Active Products"
        sections={filterSections}
        onApply={(next) => {
          if (next.category) onSelectCategory(next.category as SellerSegmentFilter);
          if (onChangeStockStatus && next.stockStatus) {
            onChangeStockStatus(
              next.stockStatus as 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
            );
          }
          if (onChangeSortBy && next.sortBy) {
            onChangeSortBy(
              next.sortBy as 'newest' | 'price_asc' | 'price_desc' | 'stock_asc'
            );
          }
        }}
        onResetAll={() => {
          onSelectCategory('all');
          onChangeStockStatus?.('all');
          onChangeSortBy?.('newest');
          onClearAllFilters?.();
        }}
        onClose={() => setFilterOpen(false)}
      />

      <View style={styles.tableFrame}>
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#1E293B" />
            <Text style={styles.loadingText}>Loading {activeCategoryDef.label} active products...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="cube-outline" size={38} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No active products match this filter</Text>
            <Text style={styles.emptySub}>
              {activeDateFilter || activeSearchQuery
                ? `No ${activeCategoryDef.label} items matched your active filters.`
                : `No active listings returned in ${activeCategoryDef.label}.`}
            </Text>
            {(activeDateFilter || activeSearchQuery) && onClearAllFilters ? (
              <TouchableOpacity onPress={onClearAllFilters} style={styles.resetFiltersBtn}>
                <Text style={styles.resetFiltersText}>Reset Filters</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : effectiveView === 'table' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            style={styles.tableOuter}
            contentContainerStyle={styles.hScrollContent}
          >
            <View>
              {/* Sticky Dark Header Row matching screenshot */}
              <View style={styles.tableHeaderRow}>
                {activeColumns.map((col) => (
                  <View key={col.key} style={[styles.tableHeaderCell, { width: col.width }]}>
                    <Text style={styles.tableHeaderText} numberOfLines={1}>
                      {col.label}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Virtualized Scrollable Table Body Only */}
              <FlatList
                data={items}
                keyExtractor={(item, idx) => `${item.segment || 'seg'}_${item.categoryId}_${idx}`}
                style={[styles.tableBodyScroll, { maxHeight: tableMaxHeight }]}
                initialNumToRender={10}
                maxToRenderPerBatch={12}
                windowSize={5}
                removeClippedSubviews={Platform.OS !== 'web'}
                nestedScrollEnabled
                showsVerticalScrollIndicator
                renderItem={({ item, index: idx }) => (
                  <TouchableOpacity
                    onPress={() => setDetailItem(item)}
                    activeOpacity={0.85}
                    style={[styles.tableDataRow, idx % 2 === 1 && styles.tableDataRowAlt]}
                  >
                    {activeColumns.map((col) => {
                      if (col.key === 'image') {
                        return (
                          <View key={col.key} style={[styles.tableCell, { width: col.width, alignItems: 'center' }]}>
                            <SmartProductImage
                              uri={item.imageUrl}
                              style={styles.tableThumb}
                              resizeMode="contain"
                              fallbackIconSize={20}
                            />
                          </View>
                        );
                      }

                      if (col.key === 'action') {
                        return (
                          <View key={col.key} style={[styles.tableCell, { width: col.width, alignItems: 'center' }]}>
                            {renderInlineActions(item)}
                          </View>
                        );
                      }

                      const val = renderCellText(item, col.key);
                      const isPrice = col.key === 'price' || col.key === 'mrpPrice';
                      const isFinal = col.key === 'finalPrice';
                      const isStock = col.key === 'totalStock';

                      return (
                        <View key={col.key} style={[styles.tableCell, { width: col.width }]}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.tableCellText,
                              isPrice && styles.priceRedText,
                              isFinal && styles.finalGreenText,
                              isStock && styles.stockBlueText,
                            ]}
                          >
                            {val}
                          </Text>
                        </View>
                      );
                    })}
                  </TouchableOpacity>
                )}
              />
            </View>
          </ScrollView>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item, idx) => `${item.segment || 'seg'}_${item.categoryId}_${idx}`}
            style={[styles.cardsScroll, { maxHeight: tableMaxHeight + 24 }]}
            initialNumToRender={8}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={Platform.OS !== 'web'}
            nestedScrollEnabled
            showsVerticalScrollIndicator
            contentContainerStyle={styles.cardsWrap}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => setDetailItem(item)}
                activeOpacity={0.9}
                style={styles.mobileCard}
              >
                <View style={styles.mobileCardTop}>
                  <SmartProductImage uri={item.imageUrl} style={styles.mobileThumb} resizeMode="contain" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.badgeLine}>
                      <Text style={styles.codeBadge}>{item.categoryId}</Text>
                      {item.segment ? (
                        <Text style={styles.segPill}>{item.segment.toUpperCase()}</Text>
                      ) : null}
                      <Text style={styles.dateMini} numberOfLines={1}>
                        {item.segment === 'electronics'
                          ? item.createdDate || item.dateAdded || ''
                          : item.dateAdded
                            ? item.dateAdded.slice(0, 10)
                            : ''}
                      </Text>
                    </View>
                    <Text style={styles.mobileTitle} numberOfLines={2}>
                      {item.productName}
                    </Text>
                    <Text style={styles.mobileMeta} numberOfLines={1}>
                      {item.brandName} · {item.categoryName} {item.color ? `· ${item.color}` : ''}
                    </Text>
                    {item.segment === 'electronics' && (
                      <Text style={styles.mobileMeta} numberOfLines={1}>
                        {[
                          item.modelName ? `Model: ${item.modelName}` : '',
                          item.batteryAverage ? `Battery: ${item.batteryAverage}` : '',
                          item.bluetoothVersion ? `BT ${item.bluetoothVersion}` : '',
                          item.outputPower || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    )}

                    <View style={styles.mobilePriceRow}>
                      <Text style={styles.finalGreenText}>{formatInr(item.finalPrice)}</Text>
                      <Text style={styles.priceStrike}>{formatInr(item.price)}</Text>
                      <Text style={styles.discountChip}>{Math.round(item.discount)}% OFF</Text>
                      <Text style={styles.stockPill}>Stock: {item.totalStock}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.mobileCardFooter}>
                  <Text style={styles.inspectHint}>
                    {item.segment === 'electronics'
                      ? 'Tap card for Electronics specs'
                      : 'Tap card for Apparel specs'}
                  </Text>
                  {renderInlineActions(item)}
                </View>
              </TouchableOpacity>
            )}
          />
        )}

        <PaginationBar
          pageIndex={pageIndex}
          pageSize={pageSize}
          pageSizeOptions={pageSizeOptions}
          totalRecords={totalRecords}
          loadedCount={items.length}
          loading={loading}
          sticky
          onChangePage={onChangePage}
          onChangePageSize={onChangePageSize}
        />
      </View>

      {/* Full Spec Inspector Modal */}
      <Modal
        visible={Boolean(detailItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {detailItem?.categoryId} — {detailItem?.productName}
              </Text>
              <TouchableOpacity onPress={() => setDetailItem(null)}>
                <Ionicons name="close" size={22} color="#1E293B" />
              </TouchableOpacity>
            </View>

            {detailItem ? (
              <ScrollView contentContainerStyle={styles.modalBody}>
                <View style={styles.modalTopPreview}>
                  <SmartProductImage uri={detailItem.imageUrl} style={styles.modalImg} resizeMode="contain" />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.finalGreenText}>{formatInr(detailItem.finalPrice)}</Text>
                    <Text style={styles.mobileMeta}>MRP: {formatInr(detailItem.price)} ({Math.round(detailItem.discount)}% off)</Text>
                    <Text style={styles.stockBlueText}>Total Stock: {detailItem.totalStock}</Text>
                    <Text style={styles.mobileMeta}>Added: {detailItem.dateAdded || '-'}</Text>
                  </View>
                </View>

                {(detailItem.segment === 'electronics' ? ELECTRONICS_COLUMNS : APPAREL_COLUMNS)
                  .filter((c) => c.key !== 'image' && c.key !== 'action')
                  .map((col) => {
                    const val = renderCellText(detailItem, col.key);
                    if (!val || val === '-') return null;
                    return (
                      <View key={col.key} style={styles.specRow}>
                        <Text style={styles.specKey}>{col.label}</Text>
                        <Text style={styles.specVal}>{val}</Text>
                      </View>
                    );
                  })}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: SPACING.lg,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  heading: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  dateBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  dateFilterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  dateFilterBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#1D4ED8' },

  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: RADIUS.sm,
    padding: 3,
    gap: 3,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  viewBtnActive: { backgroundColor: '#0F172A' },
  viewBtnText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  viewBtnTextActive: { color: '#FFFFFF' },

  amazonToolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amazonFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 13,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  amazonFilterBtnActive: { backgroundColor: '#F0FDFA', borderColor: '#0F766E' },
  amazonFilterTxt: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  amazonFilterTxtActive: { color: '#0F766E' },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  filterBadgeTxt: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },

  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 13, color: COLORS.textPrimary },

  loadingBox: { paddingVertical: 36, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  emptyBox: { paddingVertical: 32, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B' },
  emptySub: { fontSize: 12.5, color: '#64748B', textAlign: 'center', maxWidth: 420 },
  resetFiltersBtn: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: '#0F172A',
  },
  resetFiltersText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  tableFrame: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.sm,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  tableOuter: {
    backgroundColor: '#FFFFFF',
  },
  hScrollContent: {
    flexGrow: 1,
  },
  tableBodyScroll: {
    maxHeight: 420,
  },
  cardsScroll: {
    maxHeight: 440,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
  },
  tableHeaderCell: {
    paddingHorizontal: 8,
    paddingVertical: 11,
    borderRightWidth: 1,
    borderRightColor: '#1E293B',
    justifyContent: 'center',
  },
  tableHeaderText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  tableDataRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    alignItems: 'center',
    minHeight: 54,
  },
  tableDataRowAlt: { backgroundColor: '#F8FAFC' },
  tableCell: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  tableCellText: { fontSize: 12, color: '#1E293B', fontWeight: '500' },
  tableThumb: { width: 42, height: 42, borderRadius: 4, backgroundColor: '#FFFFFF' },
  priceRedText: { color: '#EF4444', fontWeight: '700' },
  finalGreenText: { color: '#16A34A', fontWeight: '800' },
  stockBlueText: { color: '#2563EB', fontWeight: '800' },

  deactivateBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  deactivateBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  inlineActionGroup: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniEditBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 6,
  },
  miniActivateBtn: {
    backgroundColor: '#16A34A',
  },
  miniDeleteBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  cardsWrap: { gap: 10, padding: 10 },
  mobileCard: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    padding: 12,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  mobileCardTop: { flexDirection: 'row', gap: 10 },
  mobileThumb: { width: 68, height: 78, borderRadius: 6, backgroundColor: '#F8FAFC' },
  badgeLine: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  codeBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  segPill: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dateMini: { fontSize: 11, color: '#64748B', marginLeft: 'auto' },
  mobileTitle: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  mobileMeta: { fontSize: 12, color: '#64748B' },
  mobilePriceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' },
  priceStrike: { fontSize: 12, color: '#EF4444', textDecorationLine: 'line-through' },
  discountChip: { fontSize: 11, fontWeight: '700', color: '#EA580C' },
  stockPill: { fontSize: 11.5, fontWeight: '800', color: '#2563EB', marginLeft: 'auto' },
  mobileCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
  },
  inspectHint: { fontSize: 11, color: '#64748B', fontStyle: 'italic' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  modalSheet: {
    maxHeight: '86%',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  modalBody: { padding: 16, gap: 8 },
  modalTopPreview: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  modalImg: { width: 80, height: 90, backgroundColor: '#F8FAFC', borderRadius: 8 },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  specKey: { width: 145, fontSize: 12, fontWeight: '700', color: '#475569' },
  specVal: { flex: 1, fontSize: 12.5, color: '#0F172A', textAlign: 'right' },
});
