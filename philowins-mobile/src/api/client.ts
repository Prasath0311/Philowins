import axios from 'axios';
import { connection } from './connection';
import { Platform } from 'react-native';
import { getStorageItem } from '../utils/storage';

export const AUTH_TOKEN_KEY = 'philowins_auth_token';
export const AUTH_USER_KEY = 'philowins_auth_user';

function resolveApiBaseUrl(): string {
  const configured =
    process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:5000/api/v1';

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (process.env.EXPO_PUBLIC_WEB_API_URL) {
      return process.env.EXPO_PUBLIC_WEB_API_URL;
    }
    const browserHost = window.location?.hostname;
    if (browserHost === 'localhost' || browserHost === '127.0.0.1') {
      try {
        const parsed = new URL(configured);
        return `${parsed.protocol}//${browserHost}:${parsed.port || '5000'}${parsed.pathname}`;
      } catch {
        return 'http://localhost:5000/api/v1';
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
    return 'http://localhost:5000';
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
  if (Array.isArray(value)) {
    return value.map(normalizeResponseMediaUrls);
  }
  const record = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (key === 'imageUrl' && typeof val === 'string') {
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
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let memoryToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setInMemoryToken(token: string | null) {
  memoryToken = token;
}

export function setUnauthorizedHandler(cb: (() => void) | null) {
  onUnauthorizedCallback = cb;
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
  (error) => {
    if (!error?.response) {
      connection.reportUnreachable();
    } else {
      connection.reportReachable();
    }
    if (error?.response?.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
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
        : !error?.response
          ? `${rawMsg} (Could not reach ${API_BASE_URL}. Ensure backend server is running and reachable on your network.)`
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
