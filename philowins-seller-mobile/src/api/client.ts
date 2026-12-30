import axios, { AxiosRequestConfig } from 'axios';
import { NativeModules, Platform } from 'react-native';
import { getStorageItem } from '../utils/storage';
import { connection } from './connection';

export const AUTH_TOKEN_KEY = 'philowins_seller_auth_token';
export const AUTH_USER_KEY = 'philowins_seller_auth_user';

function isLanOrLocalHost(host: string): boolean {
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2') return true;
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

function getMetroScriptHost(): string | null {
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL as string | undefined;
    if (!scriptURL) return null;
    const parsed = new URL(scriptURL);
    return isLanOrLocalHost(parsed.hostname) ? parsed.hostname : null;
  } catch {
    return null;
  }
}

function normalizeApiBaseUrl(url: string): string {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) return 'https://philowins.onrender.com/api/v1';
  if (/\/api\/v1$/i.test(clean)) return clean;
  return `${clean}/api/v1`;
}

function resolveApiBaseUrl(): string {
  const configured = normalizeApiBaseUrl(
    process.env.EXPO_PUBLIC_API_URL || 'https://philowins.onrender.com/api/v1'
  );

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const webConfigured = normalizeApiBaseUrl(process.env.EXPO_PUBLIC_WEB_API_URL || configured);
    const browserHost = window.location?.hostname;
    if (browserHost) {
      try {
        const parsed = new URL(webConfigured);
        if (
          parsed.hostname === 'localhost' ||
          parsed.hostname === '127.0.0.1' ||
          parsed.hostname === '10.0.2.2'
        ) {
          return `${parsed.protocol}//${browserHost}:${parsed.port || '5000'}${parsed.pathname}`;
        }
      } catch {
        return `http://${browserHost}:5000/api/v1`;
      }
    }
    return webConfigured;
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const metroHost = getMetroScriptHost();
    if (metroHost && metroHost !== 'localhost' && metroHost !== '127.0.0.1') {
      try {
        const parsed = new URL(configured);
        if (isLanOrLocalHost(parsed.hostname)) {
          return `${parsed.protocol}//${metroHost}:${parsed.port || '5000'}${parsed.pathname}`;
        }
      } catch {
        return `http://${metroHost}:5000/api/v1`;
      }
    }
  }

  return configured;
}

const API_BASE_URL = resolveApiBaseUrl();

export function getApiOrigin(): string {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return 'https://philowins.onrender.com';
  }
}

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:') || trimmed.startsWith('file:')) {
    return trimmed;
  }

  const origin = getApiOrigin();
  if (trimmed.startsWith('/')) {
    return `${origin}${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '10.0.2.2'
    ) {
      return `${origin}${parsed.pathname}${parsed.search}`;
    }
  } catch {
    return `${origin}/${trimmed.replace(/^\/+/, '')}`;
  }

  return trimmed;
}

function normalizeResponseMediaUrls(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(normalizeResponseMediaUrls);
  const record = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if ((key === 'imageUrl' || key === 'profilePhotoUrl') && typeof val === 'string') {
      copy[key] = resolveMediaUrl(val) ?? val;
    } else if (key === 'images' && Array.isArray(val)) {
      copy[key] = val.map((item) =>
        typeof item === 'string' ? resolveMediaUrl(item) ?? item : item
      );
    } else {
      copy[key] = normalizeResponseMediaUrls(val);
    }
  }
  return copy;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

let memoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;
let onApprovalBlockedCallback: (() => void) | null = null;

export function setInMemoryToken(token: string | null) {
  memoryToken = token;
}

export function setUnauthorizedHandler(cb: (() => void) | null) {
  onUnauthorizedCallback = cb;
}

export function setApprovalBlockedHandler(cb: (() => void) | null) {
  onApprovalBlockedCallback = cb;
}

apiClient.interceptors.request.use(async (config) => {
  const token = memoryToken || (await getStorageItem(AUTH_TOKEN_KEY));
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    connection.reportReachable();
    if (response?.data && typeof response.data === 'object') {
      response.data = normalizeResponseMediaUrls(response.data);
    }
    return response;
  },
  async (error) => {
    const config = error?.config as (AxiosRequestConfig & { _retryCount?: number }) | undefined;
    const method = String(config?.method || 'get').toLowerCase();
    const isTimeout =
      error?.code === 'ECONNABORTED' ||
      /timeout/i.test(String(error?.message || ''));
    const isTransientStatus =
      error?.response?.status === 502 ||
      error?.response?.status === 503 ||
      error?.response?.status === 504;

    if (
      config &&
      method === 'get' &&
      (!error?.response || isTransientStatus) &&
      (config._retryCount ?? 0) < 1
    ) {
      config._retryCount = (config._retryCount ?? 0) + 1;
      await new Promise((resolve) => setTimeout(resolve, 500));
      return apiClient.request(config);
    }

    if (!error?.response && !isTimeout) {
      connection.reportUnreachable();
    } else if (error?.response) {
      connection.reportReachable();
    }
    if (error?.response?.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    const errCode = error?.response?.data?.error?.code;
    if (
      error?.response?.status === 403 &&
      (errCode === 'SELLER_NOT_APPROVED' || errCode === 'BUSINESS_REGISTRATION_REQUIRED') &&
      onApprovalBlockedCallback
    ) {
      onApprovalBlockedCallback();
    }
    const details = error?.response?.data?.error?.details;
    const detailSummary =
      Array.isArray(details) && details.length
        ? details
            .map((d: { path?: string; message?: string }) =>
              d.path ? `${d.path}: ${d.message}` : d.message
            )
            .filter(Boolean)
            .join('\n')
        : '';

    const rawMsg =
      error?.response?.data?.error?.message ||
      error?.message ||
      'Network error while reaching Philowins server.';
    const serverMsg =
      detailSummary
        ? `${rawMsg}\n${detailSummary}`
        : isTimeout
          ? 'Request timed out while waiting for Philowins server. The server may be busy — please try again.'
          : !error?.response
            ? `${rawMsg} (Could not reach ${API_BASE_URL}. Ensure backend server is running and reachable.)`
            : rawMsg;

    const wrapped = new Error(serverMsg) as Error & {
      code?: string;
      status?: number;
      details?: unknown;
    };
    wrapped.code = error?.response?.data?.error?.code;
    wrapped.status = error?.response?.status;
    wrapped.details = details;
    return Promise.reject(wrapped);
  }
);

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}
