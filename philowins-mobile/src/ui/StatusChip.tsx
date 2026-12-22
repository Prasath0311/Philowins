import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS } from '../theme/tokens';
import { STATUS, StatusTone } from './motion';

export interface StatusChipProps {
  label: string;
  tone?: StatusTone;
  icon?: keyof typeof Ionicons.glyphMap;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  label,
  tone = 'neutral',
  icon,
  size = 'sm',
  style,
}) => {
  const palette = STATUS[tone];
  const isMd = size === 'md';

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          paddingHorizontal: isMd ? 11 : 8,
          paddingVertical: isMd ? 5 : 3,
        },
        style,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={isMd ? 14 : 12}
          color={palette.text}
          style={styles.icon}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: palette.text, fontSize: isMd ? 12 : 11 },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  icon: {
    marginRight: 4,
  },
  label: {
    fontWeight: '700',
  },
});

export default StatusChip;
