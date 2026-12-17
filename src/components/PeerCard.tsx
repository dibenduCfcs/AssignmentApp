import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { DiscoveredPeer } from '../types/p2p.types';
import { Colors, FontSizes, Radii, Spacing } from '../theme';

interface PeerCardProps {
  peer: DiscoveredPeer;
  disabled?: boolean;
  onConnect: (peer: DiscoveredPeer) => void;
}

export const PeerCard: React.FC<PeerCardProps> = ({
  peer,
  disabled = false,
  onConnect,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.infoColumn}>
        <Text style={styles.deviceName} numberOfLines={1}>
          {peer.deviceName}
        </Text>
        <Text style={styles.metaText}>
          Room: <Text style={styles.roomHighlight}>{peer.roomId}</Text>
        </Text>
        <Text style={styles.metaText}>
          {peer.ip}:{peer.port}
        </Text>
      </View>
      <TouchableOpacity
        style={[styles.connectButton, disabled && styles.connectButtonDisabled]}
        onPress={() => onConnect(peer)}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <Text style={styles.connectText}>Connect</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  infoColumn: {
    flex: 1,
    marginRight: Spacing.md,
  },
  deviceName: {
    color: Colors.textPrimary,
    fontSize: FontSizes.md,
    fontWeight: '700',
    marginBottom: 4,
  },
  metaText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  roomHighlight: {
    color: Colors.accent,
    fontWeight: '700',
  },
  connectButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.sm,
  },
  connectButtonDisabled: {
    opacity: 0.5,
  },
  connectText: {
    color: Colors.white,
    fontSize: FontSizes.sm,
    fontWeight: '700',
  },
});
