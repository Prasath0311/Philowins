import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../../theme/tokens';

const BAG_ICON = require('../../../assets/philowins-bag-logo.png');

interface PhilowinsBrandProps {
  compact?: boolean;
}

export const PhilowinsBrand: React.FC<PhilowinsBrandProps> = ({ compact = false }) => {
  const iconH = compact ? 28 : 34;
  const iconW = Math.round(iconH * (128 / 193));

  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Philowins">
      <Image
        source={BAG_ICON}
        style={{ width: iconW, height: iconH, marginRight: compact ? 6 : 8 }}
        resizeMode="contain"
      />
      <Text
        style={[
          styles.wordmark,
          compact && styles.wordmarkCompact,
          { fontFamily: FONTS.brandBold },
        ]}
      >
        Philowins
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    color: COLORS.brandYellow,
    fontSize: 25,
    lineHeight: 29,
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  wordmarkCompact: {
    fontSize: 21,
    lineHeight: 25,
  },
});
