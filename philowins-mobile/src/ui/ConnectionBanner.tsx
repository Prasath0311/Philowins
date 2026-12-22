import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../api/client';
import { connection } from '../api/connection';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import { MOTION, useReducedMotion } from './motion';

export const ConnectionBanner: React.FC = () => {
  const reduced = useReducedMotion();
  const [reachable, setReachable] = useState(connection.isReachable);
  const [checking, setChecking] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const slideY = useRef(new Animated.Value(-64)).current;

  useEffect(() => {
    return connection.subscribe((next) => {
      setReachable(next);
      if (!next) setDismissed(false);
    });
  }, []);

  const visible = !reachable && !dismissed;

  useEffect(() => {
    if (reduced) {
      slideY.setValue(visible ? 0 : -64);
      return;
    }
    Animated.timing(slideY, {
      toValue: visible ? 0 : -64,
      duration: MOTION.quick,
      easing: MOTION.easeOut,
      useNativeDriver: true,
    }).start();
  }, [reduced, slideY, visible]);

  if (!visible) return null;

  const handleRetry = async () => {
    if (checking) return;
    setChecking(true);
    try {
      await apiClient.get('/products/home', { timeout: 6000 });
      connection.reportReachable();
    } catch {
      // Response interceptor marks reachable if an HTTP error returned; network error leaves unreachable.
    } finally {
      setChecking(false);
    }
  };

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: slideY }] }]}>
      <View style={styles.inner}>
        <Ionicons name="cloud-offline-outline" size={18} color="#FCA5A5" />
        <Text style={styles.text} numberOfLines={2}>
          Cannot reach Philowins server. Check Wi-Fi or backend status.
        </Text>
        <Pressable onPress={() => void handleRetry()} style={styles.retryBtn} hitSlop={8}>
          <Text style={styles.retryText}>{checking ? 'Checking...' : 'Retry'}</Text>
        </Pressable>
        <Pressable onPress={() => setDismissed(true)} style={styles.closeBtn} hitSlop={8}>
          <Ionicons name="close" size={16} color="#E5E7EB" />
        </Pressable>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 38,
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 9980,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: '#7F1D1D',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  text: {
    flex: 1,
    color: COLORS.textInverse,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: COLORS.brandYellow,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  retryText: {
    color: COLORS.charcoalDark,
    fontSize: 11,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
});

export default ConnectionBanner;
