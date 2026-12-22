import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../theme/tokens';

export interface StepProgressProps {
  steps: string[];
  current: number;
  style?: StyleProp<ViewStyle>;
}

export const StepProgress: React.FC<StepProgressProps> = ({
  steps,
  current,
  style,
}) => {
  return (
    <View style={[styles.wrap, style]} accessibilityRole="progressbar">
      {steps.map((step, idx) => {
        const done = idx < current;
        const active = idx === current;
        const isLast = idx === steps.length - 1;

        return (
          <React.Fragment key={step}>
            <View style={styles.stepItem}>
              <View
                style={[
                  styles.circle,
                  done && styles.circleDone,
                  active && styles.circleActive,
                ]}
              >
                {done ? (
                  <Ionicons name="checkmark" size={12} color={COLORS.textInverse} />
                ) : (
                  <Text
                    style={[
                      styles.num,
                      (done || active) && styles.numActive,
                    ]}
                  >
                    {idx + 1}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.label,
                  active && styles.labelActive,
                  done && styles.labelDone,
                ]}
                numberOfLines={1}
              >
                {step}
              </Text>
            </View>
            {!isLast ? (
              <View style={[styles.line, done && styles.lineDone]} />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  stepItem: {
    alignItems: 'center',
    minWidth: 52,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: {
    backgroundColor: COLORS.successGreen,
  },
  circleActive: {
    backgroundColor: COLORS.charcoalDark,
    borderWidth: 2,
    borderColor: COLORS.brandAmber,
  },
  num: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  numActive: {
    color: COLORS.textInverse,
  },
  label: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  labelActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  labelDone: {
    color: COLORS.successGreen,
    fontWeight: '700',
  },
  line: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginBottom: 14,
    marginHorizontal: 4,
  },
  lineDone: {
    backgroundColor: COLORS.successGreen,
  },
});

export default StepProgress;
