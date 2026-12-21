import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartApi } from '../api/endpoints';
import type { CartResponse } from '../types/api.types';
import { useAuth } from './AuthContext';

interface CartContextValue {
  cart: CartResponse;
  itemCount: number;
  refreshing: boolean;
  refreshCart: () => Promise<void>;
  setCartState: (next: CartResponse) => void;
}

const EMPTY_CART: CartResponse = { items: [], grandTotal: 0 };
const CartContext = createContext<CartContextValue | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartResponse>(EMPTY_CART);
  const [itemCount, setItemCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const setCartState = useCallback((next: CartResponse) => {
    setCart(next);
    setItemCount(next.items.length);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== 'customer') {
      setCart(EMPTY_CART);
      setItemCount(0);
      return;
    }
    setRefreshing(true);
    try {
      const data = await cartApi.getCart();
      setCart(data);
      setItemCount(data.items.length);
    } catch {
      // Retain last known cart state on transient failure
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  return (
    <CartContext.Provider
      value={{ cart, itemCount, refreshing, refreshCart, setCartState }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
