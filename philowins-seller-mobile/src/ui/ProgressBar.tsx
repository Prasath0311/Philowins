import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';

export const ProgressBar: React.FC<{
  done: number;
  total: number;
  label?: string;
}> = ({ done, total, label }) => {
  const safeTotal = Math.max(1, total);
  const pct = Math.max(0, Math.min(100, Math.round((done / safeTotal) * 100)));

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityValue={{ now: pct, min: 0, max: 100 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 6, marginTop: SPACING.sm },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  track: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandAmber,
  },
});
