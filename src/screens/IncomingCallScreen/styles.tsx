import { StyleSheet } from 'react-native';
import { Colors, FontSizes, Radii, Spacing } from '../../theme';

export const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'space-between',
    padding: Spacing.xxl,
  },
  topSection: {
    alignItems: 'center',
    marginTop: Spacing.xxxl,
  },
  incomingTag: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
    marginBottom: Spacing.xl,
  },
  incomingTagText: {
    color: Colors.primary,
    fontSize: FontSizes.xs,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  avatarOuter: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.accentSoft,
    borderWidth: 2,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  avatarInitials: {
    color: Colors.accent,
    fontSize: FontSizes.hero,
    fontWeight: '800',
  },
  callerName: {
    color: Colors.textPrimary,
    fontSize: FontSizes.xxl,
    fontWeight: '800',
    textAlign: 'center',
  },
  callerMeta: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  roomPill: {
    marginTop: Spacing.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  roomText: {
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  actionColumn: {
    alignItems: 'center',
  },
  rejectButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  acceptButton: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  actionIconText: {
    color: Colors.white,
    fontSize: FontSizes.md,
    fontWeight: '800',
  },
  actionLabel: {
    color: Colors.textPrimary,
    fontSize: FontSizes.md,
    fontWeight: '700',
  },
});
