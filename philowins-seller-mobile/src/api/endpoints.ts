import { Platform } from 'react-native';
import { apiClient } from './client';
import type {
  AuthUser,
  CatalogSegment,
  OrderLineItem,
  SellerDashboardResponse,
  SellerProductSummary,
  SellerProfileResponse,
  SellerSegmentFilter,
} from '../types/api.types';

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
    return res.data.data as { token: string; user: AuthUser };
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
    return res.data.data as { categoryId: string; segment: CatalogSegment; message: string };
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
    const formData = new FormData();
    const ext = mimeType.includes('png') ? 'png' : 'jpg';

    if (Platform.OS === 'web') {
      const response = await fetch(fileUri);
      const blob = await response.blob();
      formData.append('image', blob, `slot_${slot}.${ext}`);
    } else {
      formData.append('image', {
        uri: fileUri,
        name: `slot_${slot}.${ext}`,
        type: mimeType,
      } as unknown as Blob);
    }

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
