import React, { useEffect, useRef } from 'react';
import { Animated, DimensionValue, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';
import { useReducedMotion } from './motion';

export const Skeleton: React.FC<{
  width?: DimensionValue;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ width = '100%', height, radius = RADIUS.sm, style }) => {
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

export const SkeletonGroup: React.FC<{
  label?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ label, children, style }) => (
  <View style={[styles.group, style]} accessibilityLabel={label}>
    {label ? <Text style={styles.label}>{label}</Text> : null}
    {children}
  </View>
);

const styles = StyleSheet.create({
  bone: {
    backgroundColor: '#E5E7EB',
  },
  group: {
    padding: SPACING.md,
    gap: SPACING.md,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
