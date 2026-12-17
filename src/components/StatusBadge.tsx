import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontSizes, Radii, Spacing } from '../theme';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { bg: string; fg: string; dot: string }> = {
  neutral: {
    bg: Colors.surfaceElevated,
    fg: Colors.textSecondary,
    dot: Colors.textMuted,
  },
  info: {
    bg: Colors.primarySoft,
    fg: Colors.primary,
    dot: Colors.primary,
  },
  success: {
    bg: Colors.successSoft,
    fg: Colors.success,
    dot: Colors.success,
  },
  warning: {
    bg: Colors.warningSoft,
    fg: Colors.warning,
    dot: Colors.warning,
  },
  danger: {
    bg: Colors.dangerSoft,
    fg: Colors.danger,
    dot: Colors.danger,
  },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'neutral',
}) => {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }]}>
      <View style={[styles.dot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: Spacing.sm,
  },
  label: {
    fontSize: FontSizes.xs,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
