import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import { haptics } from './haptics';
import { MOTION, useReducedMotion } from './motion';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  tone?: ToastTone;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  show: (message: string, options?: ToastOptions) => void;
  success: (message: string, options?: Omit<ToastOptions, 'tone'>) => void;
  error: (message: string, options?: Omit<ToastOptions, 'tone'>) => void;
  info: (message: string, options?: Omit<ToastOptions, 'tone'>) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const hide = useCallback(() => {
    clearTimer();
    if (reduced) {
      opacity.setValue(0);
      setToast(null);
      return;
    }
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: MOTION.quick,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 16,
        duration: MOTION.quick,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [opacity, reduced, translateY]);

  const show = useCallback(
    (message: string, options?: ToastOptions) => {
      clearTimer();
      const tone = options?.tone || 'info';
      const durationMs = options?.durationMs ?? 2400;
      idRef.current += 1;

      if (tone === 'success') haptics.success();
      else if (tone === 'error') haptics.error();
      else if (tone === 'warning') haptics.warning();

      setToast({
        id: idRef.current,
        message,
        tone,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });

      if (reduced) {
        opacity.setValue(1);
        translateY.setValue(0);
      } else {
        opacity.setValue(0);
        translateY.setValue(20);
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 1,
            duration: MOTION.quick,
            easing: MOTION.easeOut,
            useNativeDriver: true,
          }),
          Animated.spring(translateY, {
            toValue: 0,
            friction: MOTION.spring.friction,
            tension: MOTION.spring.tension,
            useNativeDriver: true,
          }),
        ]).start();
      }

      timerRef.current = setTimeout(() => {
        hide();
      }, durationMs);
    },
    [hide, opacity, reduced, translateY]
  );

  useEffect(() => clearTimer, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (message, options) => show(message, { ...options, tone: 'success' }),
      error: (message, options) => show(message, { ...options, tone: 'error' }),
      info: (message, options) => show(message, { ...options, tone: 'info' }),
      hide,
    }),
    [hide, show]
  );

  const toneIcon: keyof typeof Ionicons.glyphMap =
    toast?.tone === 'success'
      ? 'checkmark-circle'
      : toast?.tone === 'error'
      ? 'alert-circle'
      : toast?.tone === 'warning'
      ? 'warning'
      : 'information-circle';

  const toneColor =
    toast?.tone === 'success'
      ? '#4ADE80'
      : toast?.tone === 'error'
      ? '#F87171'
      : toast?.tone === 'warning'
      ? '#FBBF24'
      : COLORS.brandYellow;

  return (
    <ToastContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {toast ? (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.host,
              { opacity, transform: [{ translateY }] },
            ]}
          >
            <View style={styles.banner}>
              <Ionicons name={toneIcon} size={18} color={toneColor} style={styles.icon} />
              <Text style={styles.message} numberOfLines={2}>
                {toast.message}
              </Text>
              {toast.actionLabel && toast.onAction ? (
                <Pressable
                  onPress={() => {
                    const cb = toast.onAction;
                    hide();
                    cb?.();
                  }}
                  style={styles.actionBtn}
                  hitSlop={8}
                >
                  <Text style={styles.actionText}>{toast.actionLabel}</Text>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      show: () => undefined,
      success: () => undefined,
      error: () => undefined,
      info: () => undefined,
      hide: () => undefined,
    };
  }
  return ctx;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  host: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    bottom: 84,
    alignItems: 'center',
    zIndex: 9990,
  },
  banner: {
    maxWidth: 520,
    width: '100%',
    backgroundColor: '#1F2937',
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 8,
  },
  icon: {
    marginRight: 10,
  },
  message: {
    flex: 1,
    color: COLORS.textInverse,
    fontSize: 13,
    fontWeight: '600',
  },
  actionBtn: {
    marginLeft: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.brandAmber,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.charcoalDark,
  },
});

export default ToastProvider;
