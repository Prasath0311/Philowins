import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { PressableScale } from '../../ui/PressableScale';

export interface ErrorViewProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorView: React.FC<ErrorViewProps> = ({
  title = 'Unable to load right now',
  message,
  onRetry,
  retryLabel = 'Try again',
}) => (
  <View style={styles.centerCard}>
    <View style={[styles.iconCircle, styles.errorCircle]}>
      <Ionicons name="cloud-offline-outline" size={28} color={COLORS.dangerRed} />
    </View>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.message}>{message}</Text>
    {onRetry ? (
      <PressableScale onPress={onRetry} haptic="light" style={styles.retryBtn}>
        <Ionicons name="refresh" size={16} color={COLORS.textInverse} />
        <Text style={styles.retryText}>{retryLabel}</Text>
      </PressableScale>
    ) : null}
  </View>
);

export interface EmptyViewProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyView: React.FC<EmptyViewProps> = ({
  icon = 'cube-outline',
  title,
  subtitle,
  actionLabel,
  onAction,
}) => (
  <View style={styles.centerCard}>
    <View style={styles.iconCircle}>
      <Ionicons name={icon} size={28} color={COLORS.textSecondary} />
    </View>
    <Text style={styles.title}>{title}</Text>
    {subtitle ? <Text style={styles.message}>{subtitle}</Text> : null}
    {actionLabel && onAction ? (
      <PressableScale onPress={onAction} haptic="light" style={styles.actionBtn}>
        <Text style={styles.actionText}>{actionLabel}</Text>
      </PressableScale>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  centerCard: {
    margin: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorCircle: {
    backgroundColor: '#FEE2E2',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  message: {
    marginTop: 6,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.charcoalDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryText: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '700',
  },
  actionBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandAmber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: COLORS.charcoalDark,
    fontSize: 14,
    fontWeight: '800',
  },
});
