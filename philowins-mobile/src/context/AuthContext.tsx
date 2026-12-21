import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  setInMemoryToken,
  setUnauthorizedHandler,
} from '../api/client';
import type { AuthUser } from '../types/api.types';
import { deleteStorageItem, getStorageItem, setStorageItem } from '../utils/storage';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  signIn: (token: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = useCallback(async () => {
    setInMemoryToken(null);
    setToken(null);
    setUser(null);
    await Promise.all([
      deleteStorageItem(AUTH_TOKEN_KEY),
      deleteStorageItem(AUTH_USER_KEY),
    ]);
  }, []);

  const signIn = useCallback(async (newToken: string, newUser: AuthUser) => {
    if (newUser.role !== 'customer') {
      throw new Error('Seller accounts use the dedicated Philowins Seller app.');
    }
    setInMemoryToken(newToken);
    setToken(newToken);
    setUser(newUser);
    await Promise.all([
      setStorageItem(AUTH_TOKEN_KEY, newToken),
      setStorageItem(AUTH_USER_KEY, JSON.stringify(newUser)),
    ]);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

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
          if (parsed.role === 'customer') {
            setInMemoryToken(storedToken);
            setToken(storedToken);
            setUser(parsed);
          }
        }
      } catch {
        // Ignore corrupted stored auth state
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
