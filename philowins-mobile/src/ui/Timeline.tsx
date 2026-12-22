import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING } from '../theme/tokens';

export interface TimelineStep {
  key: string;
  title: string;
  subtitle?: string;
  timestamp?: string | null;
  status: 'done' | 'current' | 'upcoming' | 'failed';
  icon?: keyof typeof Ionicons.glyphMap;
}

export interface TimelineProps {
  steps: TimelineStep[];
  style?: StyleProp<ViewStyle>;
}

function formatStepDate(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const Timeline: React.FC<TimelineProps> = ({ steps, style }) => {
  return (
    <View style={[styles.wrap, style]}>
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1;
        const formattedTime = formatStepDate(step.timestamp);
        const dotColor =
          step.status === 'done'
            ? COLORS.successGreen
            : step.status === 'current'
            ? COLORS.brandAmber
            : step.status === 'failed'
            ? COLORS.dangerRed
            : '#D1D5DB';

        const iconName: keyof typeof Ionicons.glyphMap =
          step.icon ||
          (step.status === 'done'
            ? 'checkmark'
            : step.status === 'failed'
            ? 'close'
            : step.status === 'current'
            ? 'ellipse'
            : 'ellipse-outline');

        return (
          <View key={step.key} style={styles.row}>
            <View style={styles.railCol}>
              <View style={[styles.dot, { backgroundColor: dotColor }]}>
                <Ionicons
                  name={iconName}
                  size={step.status === 'done' || step.status === 'failed' ? 12 : 10}
                  color={step.status === 'upcoming' ? '#6B7280' : COLORS.textInverse}
                />
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.line,
                    {
                      backgroundColor:
                        step.status === 'done' ? COLORS.successGreen : '#E5E7EB',
                    },
                  ]}
                />
              ) : null}
            </View>

            <View style={[styles.content, !isLast && styles.contentSpaced]}>
              <View style={styles.titleRow}>
                <Text
                  style={[
                    styles.title,
                    step.status === 'upcoming' && styles.titleMuted,
                    step.status === 'failed' && styles.titleFailed,
                  ]}
                >
                  {step.title}
                </Text>
                {formattedTime ? (
                  <Text style={styles.time}>{formattedTime}</Text>
                ) : null}
              </View>
              {step.subtitle ? (
                <Text style={styles.subtitle}>{step.subtitle}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    paddingTop: SPACING.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  railCol: {
    width: 24,
    alignItems: 'center',
  },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  line: {
    width: 2,
    flex: 1,
    marginVertical: 3,
    minHeight: 16,
  },
  content: {
    flex: 1,
    paddingLeft: 10,
  },
  contentSpaced: {
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  titleMuted: {
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  titleFailed: {
    color: COLORS.dangerRed,
  },
  time: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});

export default Timeline;
