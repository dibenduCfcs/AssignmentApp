import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { PermissionSnapshot } from '../types/p2p.types';
import { Colors, FontSizes, Radii, Spacing } from '../theme';

interface PermissionBannerProps {
  permissions: PermissionSnapshot;
  onRequest: () => void;
  onOpenSettings: () => void;
}

export const PermissionBanner: React.FC<PermissionBannerProps> = ({
  permissions,
  onRequest,
  onOpenSettings,
}) => {
  if (permissions.allGranted) {
    return null;
  }

  const missingList = [
    !permissions.cameraGranted ? 'Camera' : null,
    !permissions.microphoneGranted ? 'Microphone' : null,
  ]
    .filter(Boolean)
    .join(' & ');

  return (
    <View style={styles.container}>
      <View style={styles.textBlock}>
        <Text style={styles.title}>{missingList} Permission Required</Text>
        <Text style={styles.description}>
          {permissions.blockedPermanently
            ? 'Permissions were permanently denied. Open Android Settings to enable Camera and Microphone access.'
            : 'Camera and Microphone access are required for two-way peer-to-peer video calling.'}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.button}
        onPress={permissions.blockedPermanently ? onOpenSettings : onRequest}
        activeOpacity={0.8}
      >
        <Text style={styles.buttonText}>
          {permissions.blockedPermanently ? 'Open Settings' : 'Grant Access'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.warningSoft,
    borderWidth: 1,
    borderColor: Colors.warning,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  textBlock: {
    marginBottom: Spacing.sm,
  },
  title: {
    color: Colors.warning,
    fontSize: FontSizes.md,
    fontWeight: '700',
    marginBottom: 4,
  },
  description: {
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    lineHeight: 19,
  },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.warning,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
  },
  buttonText: {
    color: Colors.black,
    fontSize: FontSizes.sm,
    fontWeight: '700',
  },
});
