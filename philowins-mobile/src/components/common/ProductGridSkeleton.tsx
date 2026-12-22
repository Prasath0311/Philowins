import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { COLORS, SPACING } from '../../theme/tokens';
import { SkeletonCard } from '../../ui/Skeleton';

export interface ProductGridSkeletonProps {
  count?: number;
  label?: string;
}

export const ProductGridSkeleton: React.FC<ProductGridSkeletonProps> = ({
  count = 6,
  label,
}) => {
  const { gridColumns, contentWidth } = useResponsiveLayout();
  const horizontalPad = SPACING.md * 2;
  const gap = 10;
  const cardWidth = Math.floor(
    (Math.max(contentWidth - horizontalPad, 280) - gap * (gridColumns - 1)) / gridColumns
  );

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.grid}>
        {Array.from({ length: count }).map((_, idx) => (
          <View key={idx} style={{ width: cardWidth }}>
            <SkeletonCard />
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
    padding: SPACING.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});

export default ProductGridSkeleton;
