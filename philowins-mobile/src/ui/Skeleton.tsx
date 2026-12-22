import React, { useEffect, useRef } from 'react';
import { Animated, DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import { useReducedMotion } from './motion';

export interface SkeletonProps {
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height,
  radius = RADIUS.sm,
  style,
}) => {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(reduced ? 0.7 : 0.45)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.7);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.92,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);

  return (
    <Animated.View
      style={[
        styles.bone,
        { width, height, borderRadius: radius, opacity },
        style,
      ]}
    />
  );
};

export const SkeletonCard: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => (
  <View style={[styles.card, style]}>
    <Skeleton height={138} radius={RADIUS.sm} />
    <Skeleton height={12} width="52%" style={styles.mtSm} />
    <Skeleton height={14} width="92%" style={styles.mtXs} />
    <Skeleton height={14} width="68%" style={styles.mtXs} />
    <View style={styles.priceRow}>
      <Skeleton height={18} width={64} />
      <Skeleton height={18} width={44} radius={RADIUS.pill} />
    </View>
  </View>
);

export const OrdersSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <View style={styles.ordersWrap}>
    {Array.from({ length: count }).map((_, idx) => (
      <View key={idx} style={styles.orderCard}>
        <View style={styles.orderTop}>
          <Skeleton height={14} width="46%" />
          <Skeleton height={22} width={86} radius={RADIUS.pill} />
        </View>
        <View style={styles.orderMid}>
          <Skeleton height={64} width={64} radius={RADIUS.sm} />
          <View style={styles.orderInfo}>
            <Skeleton height={15} width="86%" />
            <Skeleton height={12} width="55%" style={styles.mtXs} />
            <Skeleton height={16} width="34%" style={styles.mtSm} />
          </View>
        </View>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  bone: {
    backgroundColor: '#E5E7EB',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
  },
  mtXs: {
    marginTop: 6,
  },
  mtSm: {
    marginTop: 10,
  },
  priceRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ordersWrap: {
    padding: SPACING.md,
    gap: 12,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  orderMid: {
    flexDirection: 'row',
    gap: 12,
  },
  orderInfo: {
    flex: 1,
  },
});

export default Skeleton;
