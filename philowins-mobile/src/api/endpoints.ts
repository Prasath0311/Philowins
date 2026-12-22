import { Platform } from 'react-native';
import { apiClient } from './client';
import type {
  AuthUser,
  CartResponse,
  CatalogSegment,
  DeliveryAddress,
  HomeFeedResponse,
  OrderLineItem,
  ProductCardItem,
  ProductDetail,
  SellerDashboardResponse,
  SellerProductSummary,
} from '../types/api.types';

export const authApi = {
  registerCustomer: async (payload: { email: string; mobile: string; password: string }) => {
    const res = await apiClient.post('/auth/customer/register', payload);
    return res.data.data;
  },
  verifyCustomerOtp: async (payload: { email: string; mobile: string; otp: string }) => {
    const res = await apiClient.post('/auth/customer/verify-otp', payload);
    return res.data.data;
  },
  loginCustomer: async (payload: { mobile: string; password: string }) => {
    const res = await apiClient.post('/auth/customer/login', payload);
    return res.data.data as { token: string; user: AuthUser };
  },
  requestCustomerOtp: async (mobile: string) => {
    const res = await apiClient.post('/auth/customer/otp/request', { mobile });
    return res.data.data;
  },
  resetCustomerPassword: async (payload: { mobile: string; otp: string; newPassword: string }) => {
    const res = await apiClient.post('/auth/customer/password/reset', payload);
    return res.data.data;
  },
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

export const productsApi = {
  getHome: async () => {
    const res = await apiClient.get('/products/home');
    return res.data.data as HomeFeedResponse;
  },
  listSegment: async (
    segment: CatalogSegment,
    params?: {
      categoryName?: string;
      gender?: string;
      search?: string;
      brandName?: string;
      color?: string;
      minPrice?: number;
      maxPrice?: number;
      inStockOnly?: boolean;
      sortBy?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'discount_desc' | 'name_asc';
      page?: number;
      pageSize?: number;
    }
  ) => {
    const res = await apiClient.get(`/products/categories/${segment}`, { params });
    return res.data.data as {
      segment: CatalogSegment;
      page: number;
      pageSize: number;
      totalRecords: number;
      totalPages?: number;
      items: ProductCardItem[];
    };
  },
  search: async (
    q: string,
    segment: 'all' | 'apparel' | 'electronics' | CatalogSegment = 'all',
    params?: {
      page?: number;
      pageSize?: number;
      categoryName?: string;
      minPrice?: number;
      maxPrice?: number;
      inStockOnly?: boolean;
      sortBy?: 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'discount_desc';
    }
  ) => {
    const res = await apiClient.get('/products/search', {
      params: { q, segment, ...(params || {}) },
    });
    return res.data.data as {
      query: string;
      segment?: string;
      page?: number;
      pageSize?: number;
      totalRecords?: number;
      totalPages?: number;
      count: number;
      items: ProductCardItem[];
    };
  },
  getDetail: async (categoryId: string) => {
    const res = await apiClient.get(`/products/${encodeURIComponent(categoryId)}`);
    return res.data.data as ProductDetail;
  },
  getLookups: async (type: string) => {
    const res = await apiClient.get(`/products/lookups/${encodeURIComponent(type)}`);
    return res.data.data as { type: string; items: Array<{ id?: number; label: string; code?: string }> };
  },
  recordView: async (categoryId: string) => {
    await apiClient.post('/products/browse-history', { categoryId });
  },
};

export const customerApi = {
  getProfile: async () => {
    const res = await apiClient.get('/customer/profile');
    return res.data.data as {
      role: 'customer';
      mobile: string;
      email: string;
      name: string | null;
      defaultAddress: DeliveryAddress | null;
    };
  },
  listAddresses: async () => {
    const res = await apiClient.get('/customer/addresses');
    return res.data.data.addresses as DeliveryAddress[];
  },
  addAddress: async (payload: Omit<DeliveryAddress, 'id' | 'date' | 'email' | 'mobileNo'>) => {
    const res = await apiClient.post('/customer/addresses', payload);
    return res.data.data.addresses as DeliveryAddress[];
  },
  setDefaultAddress: async (addressId: number) => {
    const res = await apiClient.patch(`/customer/addresses/${addressId}/default`);
    return res.data.data.addresses as DeliveryAddress[];
  },
  deleteAddress: async (addressId: number) => {
    const res = await apiClient.delete(`/customer/addresses/${addressId}`);
    return res.data.data.addresses as DeliveryAddress[];
  },
};

export const cartApi = {
  getCart: async () => {
    const res = await apiClient.get('/cart');
    return res.data.data as CartResponse;
  },
  getCount: async () => {
    const res = await apiClient.get('/cart/count');
    return res.data.data as { itemCount: number; totalQuantity: number };
  },
  addItem: async (payload: { categoryId: string; size: string; quantity: number; color?: string }) => {
    const res = await apiClient.post('/cart/items', payload);
    return res.data.data as CartResponse;
  },
  incrementItem: async (cartId: number) => {
    const res = await apiClient.patch(`/cart/items/${cartId}/increment`);
    return res.data.data as CartResponse;
  },
  removeItem: async (cartId: number) => {
    const res = await apiClient.delete(`/cart/items/${cartId}`);
    return res.data.data as CartResponse;
  },
};

export const ordersApi = {
  checkout: async (paymentMode: 'cash' | 'UPI' | 'UPI_CREDIT_CARD') => {
    const res = await apiClient.post('/orders/checkout', { paymentMode });
    return res.data.data as {
      orderId: string;
      subtotal: number;
      deliveryCharges: number;
      totalAmount: number;
      paymentMode: string;
      paymentStatus: string;
      itemCount: number;
    };
  },
  confirmPayment: async (
    orderId: string,
    payload: { paymentMode: 'cash' | 'UPI' | 'UPI_CREDIT_CARD'; message?: string }
  ) => {
    const res = await apiClient.post(`/orders/${encodeURIComponent(orderId)}/payment/confirm`, payload);
    return res.data.data;
  },
  listPaidOrders: async (
    pageIndex = 1,
    pageSize = 20,
    filters?: {
      status?: 'all' | 'paid' | 'pending' | 'packed' | 'not_packed';
      date?: string;
      search?: string;
    }
  ) => {
    const params: Record<string, string | number> = { pageIndex, pageSize };
    if (filters?.status) params.status = filters.status;
    if (filters?.date) params.date = filters.date;
    if (filters?.search && filters.search.trim()) params.search = filters.search.trim();
    const res = await apiClient.get('/orders', { params });
    return res.data.data as {
      status?: string;
      pageIndex: number;
      pageSize: number;
      totalRecords: number;
      totalPages?: number;
      items: OrderLineItem[];
    };
  },
  listAllOrders: async () => {
    const res = await apiClient.get('/orders/all');
    return res.data.data.items as OrderLineItem[];
  },
  getOrderDetail: async (orderId: string) => {
    const res = await apiClient.get(`/orders/${encodeURIComponent(orderId)}`);
    return res.data.data as { orderId: string; items: OrderLineItem[] };
  },
};

export const sellerApi = {
  getDashboard: async (date?: string) => {
    const res = await apiClient.get('/seller/dashboard', { params: date ? { date } : undefined });
    return res.data.data as SellerDashboardResponse;
  },
  listProducts: async (segment: CatalogSegment, pageIndex = 1, pageSize = 20) => {
    const res = await apiClient.get('/seller/products', { params: { segment, pageIndex, pageSize } });
    return res.data.data as {
      segment: CatalogSegment;
      pageIndex: number;
      pageSize: number;
      totalRecords: number;
      items: SellerProductSummary[];
    };
  },
  createProduct: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/seller/products', payload);
    return res.data.data as { categoryId: string; segment: CatalogSegment; message: string };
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
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return res.data.data;
  },
  listOrders: async (
    filter: 'all_paid' | 'confirmed' | 'pending' | 'not_packed' = 'all_paid',
    pageIndex = 1,
    pageSize = 20
  ) => {
    const res = await apiClient.get('/seller/orders', { params: { filter, pageIndex, pageSize } });
    return res.data.data as {
      filter: string;
      pageIndex: number;
      pageSize: number;
      totalRecords: number;
      items: OrderLineItem[];
    };
  },
};
