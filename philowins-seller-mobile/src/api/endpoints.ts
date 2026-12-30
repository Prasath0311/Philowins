import { Platform } from 'react-native';
import { apiClient } from './client';
import type {
  AuthUser,
  BusinessRegistrationFieldOptions,
  BusinessRegistrationRecord,
  BusinessRegistrationSubmitPayload,
  CatalogSegment,
  OrderLineItem,
  SellerApprovalStatus,
  SellerBusinessRegistrationState,
  SellerDashboardResponse,
  SellerProductSummary,
  SellerProfilePhotoResponse,
  SellerProfileResponse,
  SellerSegmentFilter,
} from '../types/api.types';

async function buildImageUploadFormData(
  fileUri: string,
  mimeType = 'image/jpeg',
  baseName = 'image',
  fileName?: string
): Promise<FormData> {
  const formData = new FormData();
  const normalizedMime = mimeType.toLowerCase();
  const ext = normalizedMime.includes('png')
    ? 'png'
    : normalizedMime.includes('webp')
      ? 'webp'
      : 'jpg';
  const uploadName = fileName && fileName.trim() ? fileName.trim() : `${baseName}.${ext}`;

  if (Platform.OS === 'web') {
    const response = await fetch(fileUri);
    const blob = await response.blob();
    if (blob.size > 2 * 1024 * 1024) {
      throw new Error('Image size must be 2 MB or smaller.');
    }
    const blobType = (blob.type || normalizedMime).toLowerCase();
    const webExt = blobType.includes('png')
      ? 'png'
      : blobType.includes('webp')
        ? 'webp'
        : ext;
    const webName = fileName && fileName.trim() ? fileName.trim() : `${baseName}.${webExt}`;
    formData.append('image', blob, webName);
  } else {
    formData.append('image', {
      uri: fileUri,
      name: uploadName,
      type: mimeType,
    } as unknown as Blob);
  }

  return formData;
}

export const sellerAuthApi = {
  registerSeller: async (payload: {
    userName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
  }) => {
    const res = await apiClient.post('/auth/seller/register', payload);
    return res.data.data;
  },
  verifySellerOtp: async (payload: { email: string; mobile: string; otp: string }) => {
    const res = await apiClient.post('/auth/seller/verify-otp', payload);
    return res.data.data;
  },
  loginSeller: async (payload: { email: string; password: string }) => {
    const res = await apiClient.post('/auth/seller/login', payload);
    return res.data.data as {
      token: string;
      user: AuthUser;
      businessRegistration?: BusinessRegistrationRecord | null;
    };
  },
  requestSellerOtp: async (mobile: string) => {
    const res = await apiClient.post('/auth/seller/otp/request', { mobile });
    return res.data.data;
  },
  resetSellerPassword: async (payload: { mobile: string; otp: string; newPassword: string }) => {
    const res = await apiClient.post('/auth/seller/password/reset', payload);
    return res.data.data;
  },
};

export const sellerLookupApi = {
  getLookups: async (type: string) => {
    const res = await apiClient.get(`/products/lookups/${encodeURIComponent(type)}`);
    return res.data.data as {
      type: string;
      items: Array<{ id?: number; label: string; code?: string; count?: number }>;
    };
  },
  getElectronicsFields: async () => {
    const res = await apiClient.get('/products/lookups/electronics-fields');
    return (res.data.data?.fields || {}) as Record<
      string,
      Array<{ label: string; code?: string; count?: number }>
    >;
  },
};

export const sellerApi = {
  getProfile: async () => {
    const res = await apiClient.get('/seller/profile');
    return res.data.data as SellerProfileResponse;
  },
  uploadProfilePhoto: async (fileUri: string, mimeType = 'image/jpeg', fileName?: string) => {
    const formData = await buildImageUploadFormData(
      fileUri,
      mimeType,
      'seller_profile_photo',
      fileName
    );
    const res = await apiClient.put('/seller/profile/photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data as SellerProfilePhotoResponse;
  },
  removeProfilePhoto: async () => {
    const res = await apiClient.delete('/seller/profile/photo');
    return res.data.data as SellerProfilePhotoResponse;
  },
  getBusinessRegistration: async () => {
    const res = await apiClient.get('/seller/business-registration');
    return res.data.data as SellerBusinessRegistrationState;
  },
  getBusinessRegistrationOptions: async () => {
    const res = await apiClient.get('/seller/business-registration/options');
    return res.data.data as BusinessRegistrationFieldOptions;
  },
  submitBusinessRegistration: async (payload: BusinessRegistrationSubmitPayload) => {
    const res = await apiClient.post('/seller/business-registration', payload);
    return res.data.data as SellerBusinessRegistrationState & {
      businessRegistrationId: number;
      token: string;
      user: AuthUser;
      approvalStatus: SellerApprovalStatus;
    };
  },
  refreshSession: async () => {
    const res = await apiClient.post('/seller/session/refresh');
    return res.data.data as SellerBusinessRegistrationState & {
      token: string;
      user: AuthUser;
    };
  },
  getDashboard: async (date?: string) => {
    const res = await apiClient.get('/seller/dashboard', { params: date ? { date } : undefined });
    return res.data.data as SellerDashboardResponse;
  },
  listProducts: async (
    segment: SellerSegmentFilter = 'all',
    pageIndex = 1,
    pageSize = 20,
    date?: string,
    status: 'active' | 'inactive' | 'all' = 'active',
    search?: string,
    extra?: {
      approvalStatus?: 'all' | 'pending' | 'approved' | 'rejected' | 'suspended';
      categoryName?: string;
      brandName?: string;
      stockStatus?: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
      minPrice?: number;
      maxPrice?: number;
      sortBy?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc' | 'name_asc';
    }
  ) => {
    const params: Record<string, string | number> = { segment, status, pageIndex, pageSize };
    if (date) params.date = date;
    if (search && search.trim()) params.search = search.trim();
    if (extra?.approvalStatus && extra.approvalStatus !== 'all') {
      params.approvalStatus = extra.approvalStatus;
    }
    if (extra?.categoryName) params.categoryName = extra.categoryName;
    if (extra?.brandName) params.brandName = extra.brandName;
    if (extra?.stockStatus && extra.stockStatus !== 'all') params.stockStatus = extra.stockStatus;
    if (extra?.minPrice !== undefined) params.minPrice = extra.minPrice;
    if (extra?.maxPrice !== undefined) params.maxPrice = extra.maxPrice;
    if (extra?.sortBy && extra.sortBy !== 'newest') params.sortBy = extra.sortBy;
    const res = await apiClient.get('/seller/products', { params });
    return res.data.data as {
      segment: SellerSegmentFilter;
      status?: 'active' | 'inactive' | 'all';
      approvalStatus?: string;
      approvalTableSupported?: boolean;
      approvalSummary?: { pending: number; approved: number; rejected: number; suspended: number };
      date?: string | null;
      search?: string | null;
      stockStatus?: string;
      sortBy?: string;
      pageIndex: number;
      pageSize: number;
      totalRecords: number;
      totalPages?: number;
      segmentCounts?: Record<string, number>;
      items: SellerProductSummary[];
    };
  },
  getProductDetail: async (categoryId: string) => {
    const res = await apiClient.get(`/seller/products/${encodeURIComponent(categoryId)}`);
    return res.data.data as SellerProductSummary;
  },
  createProduct: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/seller/products', payload);
    return res.data.data as {
      categoryId: string;
      segment: CatalogSegment;
      isActive?: string;
      approvalStatus?: string;
      approvalTableSupported?: boolean;
      message: string;
    };
  },
  updateProduct: async (categoryId: string, payload: Record<string, unknown>) => {
    const res = await apiClient.put(`/seller/products/${encodeURIComponent(categoryId)}`, payload);
    return res.data.data as SellerProductSummary;
  },
  toggleProductStatus: async (categoryId: string, isActive: 'Yes' | 'No') => {
    const res = await apiClient.patch(`/seller/products/${encodeURIComponent(categoryId)}/status`, {
      isActive,
    });
    return res.data.data as { categoryId: string; segment: CatalogSegment; isActive: 'Yes' | 'No' };
  },
  deleteProduct: async (categoryId: string) => {
    const res = await apiClient.delete(`/seller/products/${encodeURIComponent(categoryId)}`);
    return res.data.data as { categoryId: string; segment: CatalogSegment; deleted: boolean; mode?: string };
  },
  uploadImage: async (categoryId: string, slot: number, fileUri: string, mimeType = 'image/jpeg') => {
    const formData = await buildImageUploadFormData(fileUri, mimeType, `slot_${slot}`);
    const res = await apiClient.put(
      `/seller/products/${encodeURIComponent(categoryId)}/images/${slot}`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data as { categoryId: string; slot: number; imageUrl: string };
  },
  removeImage: async (categoryId: string, slot: number) => {
    const res = await apiClient.delete(
      `/seller/products/${encodeURIComponent(categoryId)}/images/${slot}`
    );
    return res.data.data as { categoryId: string; slot: number; removed: boolean };
  },
  listOrders: async (
    filter: 'all_paid' | 'confirmed' | 'pending' | 'not_packed' | 'packed' = 'all_paid',
    pageIndex = 1,
    pageSize = 20,
    date?: string,
    search?: string,
    extra?: {
      paymentMode?: 'all' | 'cash' | 'UPI' | 'UPI_CREDIT_CARD';
      sortBy?: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
    }
  ) => {
    const params: Record<string, string | number> = { filter, pageIndex, pageSize };
    if (date) params.date = date;
    if (search && search.trim()) params.search = search.trim();
    if (extra?.paymentMode && extra.paymentMode !== 'all') params.paymentMode = extra.paymentMode;
    if (extra?.sortBy && extra.sortBy !== 'newest') params.sortBy = extra.sortBy;
    const res = await apiClient.get('/seller/orders', { params });
    return res.data.data as {
      filter: string;
      date?: string | null;
      search?: string | null;
      paymentMode?: string;
      sortBy?: string;
      pageIndex: number;
      pageSize: number;
      totalRecords: number;
      totalPages?: number;
      items: OrderLineItem[];
    };
  },
  updateOrderPacking: async (
    orderId: string,
    packingStatus: 'Packed' | 'Not Packed',
    itemId?: number
  ) => {
    const res = await apiClient.patch(
      `/seller/orders/${encodeURIComponent(orderId)}/packing`,
      { packingStatus, ...(itemId !== undefined ? { itemId } : {}) }
    );
    return res.data.data as {
      orderId: string;
      itemId: number | null;
      packingStatus: 'Packed' | 'Not Packed';
      packingDate: string | null;
    };
  },
};
