import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ConnectionStatus, NetworkSnapshot } from '../types/p2p.types';
import { Colors, FontSizes, Radii, Spacing } from '../theme';

interface ConnectionDiagnosticsBarProps {
  network: NetworkSnapshot;
  connectionStatus: ConnectionStatus;
  reason?: string;
  onReconnect?: () => void;
  showReconnect?: boolean;
}

export const ConnectionDiagnosticsBar: React.FC<
  ConnectionDiagnosticsBarProps
> = ({ network, connectionStatus, reason, onReconnect, showReconnect }) => {
  if (
    network.isConnected &&
    connectionStatus !== 'disconnected' &&
    connectionStatus !== 'error' &&
    connectionStatus !== 'reconnecting'
  ) {
    return null;
  }

  const isOffline = !network.isConnected;
  const message = isOffline
    ? 'Local Wi-Fi / hotspot disconnected. Reconnect to the same local network.'
    : reason || 'Connection interrupted.';

  return (
    <View style={[styles.bar, isOffline ? styles.barDanger : styles.barWarning]}>
      <View style={styles.textColumn}>
        <Text style={styles.title}>
          {isOffline
            ? 'Network Offline'
            : connectionStatus === 'reconnecting'
              ? 'Reconnecting...'
              : 'Connection Lost'}
        </Text>
        <Text style={styles.message}>{message}</Text>
      </View>
      {showReconnect && onReconnect && network.isConnected ? (
        <TouchableOpacity
          style={styles.reconnectBtn}
          onPress={onReconnect}
          activeOpacity={0.8}
        >
          <Text style={styles.reconnectText}>Reconnect</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  barDanger: {
    backgroundColor: Colors.dangerSoft,
    borderColor: Colors.danger,
  },
  barWarning: {
    backgroundColor: Colors.warningSoft,
    borderColor: Colors.warning,
  },
  textColumn: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: FontSizes.sm,
    fontWeight: '700',
  },
  message: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  reconnectBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
  },
  reconnectText: {
    color: Colors.white,
    fontSize: FontSizes.xs,
    fontWeight: '700',
  },
});
