import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  setApprovalBlockedHandler,
  setInMemoryToken,
  setUnauthorizedHandler,
} from '../api/client';
import { sellerApi } from '../api/endpoints';
import type {
  AuthUser,
  BusinessRegistrationRecord,
  SellerApprovalStatus,
} from '../types/api.types';
import { deleteStorageItem, getStorageItem, setStorageItem } from '../utils/storage';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  businessRegistration: BusinessRegistrationRecord | null;
  approvalStatus: SellerApprovalStatus;
  loading: boolean;
  syncingStatus: boolean;
  signIn: (
    token: string,
    user: AuthUser,
    businessRegistration?: BusinessRegistrationRecord | null
  ) => Promise<void>;
  updateSession: (
    token: string,
    user: AuthUser,
    businessRegistration?: BusinessRegistrationRecord | null
  ) => Promise<void>;
  refreshBusinessStatus: () => Promise<{
    user: AuthUser;
    businessRegistration: BusinessRegistrationRecord | null;
    approvalStatus: SellerApprovalStatus;
  } | null>;
  updateUserPhoto: (patch: {
    hasProfilePhoto: boolean;
    profilePhotoUrl: string | null;
    profilePhotoUpdatedAt?: string | null;
  }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [businessRegistration, setBusinessRegistration] =
    useState<BusinessRegistrationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncingStatus, setSyncingStatus] = useState(false);
  const syncLock = useRef(false);

  const signOut = useCallback(async () => {
    setInMemoryToken(null);
    setToken(null);
    setUser(null);
    setBusinessRegistration(null);
    await Promise.all([
      deleteStorageItem(AUTH_TOKEN_KEY),
      deleteStorageItem(AUTH_USER_KEY),
    ]);
  }, []);

  const persistSession = useCallback(
    async (
      newToken: string,
      newUser: AuthUser,
      newBusinessRegistration?: BusinessRegistrationRecord | null
    ) => {
      if (newUser.role !== 'seller') {
        throw new Error('This app is strictly for Philowins Seller accounts.');
      }
      setInMemoryToken(newToken);
      setToken(newToken);
      setUser(newUser);
      if (newBusinessRegistration !== undefined) {
        setBusinessRegistration(newBusinessRegistration);
      }
      await Promise.all([
        setStorageItem(AUTH_TOKEN_KEY, newToken),
        setStorageItem(AUTH_USER_KEY, JSON.stringify(newUser)),
      ]);
    },
    []
  );

  const refreshBusinessStatus = useCallback(async () => {
    if (syncLock.current) return null;
    syncLock.current = true;
    setSyncingStatus(true);
    try {
      const refreshed = await sellerApi.refreshSession();
      await persistSession(refreshed.token, refreshed.user, refreshed.businessRegistration);
      return {
        user: refreshed.user,
        businessRegistration: refreshed.businessRegistration,
        approvalStatus: refreshed.approvalStatus,
      };
    } catch {
      return null;
    } finally {
      syncLock.current = false;
      setSyncingStatus(false);
    }
  }, [persistSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    setApprovalBlockedHandler(() => {
      void refreshBusinessStatus();
    });
    return () => {
      setUnauthorizedHandler(null);
      setApprovalBlockedHandler(null);
    };
  }, [signOut, refreshBusinessStatus]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          getStorageItem(AUTH_TOKEN_KEY),
          getStorageItem(AUTH_USER_KEY),
        ]);
        if (active && storedToken && storedUser) {
          const parsed = JSON.parse(storedUser) as AuthUser;
          if (parsed.role === 'seller') {
            setInMemoryToken(storedToken);
            setToken(storedToken);
            setUser(parsed);
            // Always verify latest approval & BusinessRegistrationDetails from DB
            try {
              const refreshed = await sellerApi.refreshSession();
              if (active) {
                await persistSession(
                  refreshed.token,
                  refreshed.user,
                  refreshed.businessRegistration
                );
              }
            } catch {
              // Keep restored session if temporarily offline; 401 handler signs out if invalid
            }
          }
        }
      } catch {
        // Ignore corrupted stored state
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [persistSession]);

  const updateUserPhoto = useCallback(
    async (patch: {
      hasProfilePhoto: boolean;
      profilePhotoUrl: string | null;
      profilePhotoUpdatedAt?: string | null;
    }) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next: AuthUser = {
          ...prev,
          hasProfilePhoto: patch.hasProfilePhoto,
          profilePhotoUrl: patch.profilePhotoUrl,
          profilePhotoUpdatedAt: patch.profilePhotoUpdatedAt ?? null,
        };
        void setStorageItem(AUTH_USER_KEY, JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const approvalStatus: SellerApprovalStatus = user?.approvalStatus || 'NOT_SUBMITTED';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        businessRegistration,
        approvalStatus,
        loading,
        syncingStatus,
        signIn: persistSession,
        updateSession: persistSession,
        refreshBusinessStatus,
        updateUserPhoto,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
