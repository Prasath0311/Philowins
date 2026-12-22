import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS } from '../theme/tokens';
import { STATUS, StatusTone } from './motion';

export const StatusChip: React.FC<{
  label: string;
  tone?: StatusTone;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, tone = 'neutral', icon, compact = false, style }) => {
  const palette = STATUS[tone];

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          paddingHorizontal: compact ? 8 : 11,
          paddingVertical: compact ? 3 : 5,
        },
        style,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={compact ? 12 : 14}
          color={palette.text}
          style={styles.icon}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: palette.text, fontSize: compact ? 11 : 12 },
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
  icon: { marginRight: 4 },
  label: { fontWeight: '700' },
});
