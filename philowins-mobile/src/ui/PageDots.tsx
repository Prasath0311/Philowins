import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { COLORS } from '../theme/tokens';

export interface PageDotsProps {
  count: number;
  activeIndex: number;
  activeColor?: string;
  inactiveColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const PageDots: React.FC<PageDotsProps> = ({
  count,
  activeIndex,
  activeColor = COLORS.charcoalDark,
  inactiveColor = '#D1D5DB',
  style,
}) => {
  if (count <= 1) return null;

  return (
    <View style={[styles.row, style]} accessibilityLabel={`Image ${activeIndex + 1} of ${count}`}>
      {Array.from({ length: count }).map((_, idx) => {
        const active = idx === activeIndex;
        return (
          <View
            key={idx}
            style={[
              styles.dot,
              {
                width: active ? 18 : 6,
                backgroundColor: active ? activeColor : inactiveColor,
                opacity: active ? 1 : 0.85,
              },
            ]}
          />
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 999,
  },
});

export default PageDots;
