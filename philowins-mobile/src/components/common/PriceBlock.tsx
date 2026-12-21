import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/tokens';
import { formatInr } from '../../utils/currency';

interface PriceBlockProps {
  finalPrice: number;
  mrpPrice: number;
  discount?: number;
  compact?: boolean;
}

export const PriceBlock: React.FC<PriceBlockProps> = ({
  finalPrice,
  mrpPrice,
  discount,
  compact = false,
}) => {
  const showMrp = mrpPrice > finalPrice && mrpPrice > 0;
  const pct =
    discount && discount > 0
      ? Math.round(discount)
      : showMrp
        ? Math.round(((mrpPrice - finalPrice) / mrpPrice) * 100)
        : 0;

  return (
    <View style={styles.row}>
      <Text style={[styles.final, compact && styles.finalCompact]}>{formatInr(finalPrice)}</Text>
      {showMrp && (
        <Text style={[styles.mrp, compact && styles.mrpCompact]}>{formatInr(mrpPrice)}</Text>
      )}
      {pct > 0 && <Text style={styles.pct}>-{pct}%</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
  },
  final: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  finalCompact: {
    fontSize: 14,
  },
  mrp: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  mrpCompact: {
    fontSize: 11,
  },
  pct: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.dealRed,
  },
});
