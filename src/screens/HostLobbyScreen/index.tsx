import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConnectionDiagnosticsBar } from '../../components/ConnectionDiagnosticsBar';
import { HeaderBar } from '../../components/HeaderBar';
import { PermissionBanner } from '../../components/PermissionBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import type {
  ConnectionStatus,
  NetworkSnapshot,
  PermissionSnapshot,
  ServerStatus,
} from '../../types/p2p.types';
import { DEFAULT_SIGNALING_PORT } from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';
import { generateRoomId } from '../../utils/roomId';
import { parseValidPort } from '../../utils/validators';
import { hostLobbyService } from './hostLobby.service';
import { styles } from './styles';

interface HostLobbyScreenProps {
  deviceName: string;
  serverStatus: ServerStatus;
  nsdRegistered: boolean;
  serverMessage: string;
  connectionStatus: ConnectionStatus;
  peerName: string;
  peerIp: string;
  network: NetworkSnapshot;
  permissions: PermissionSnapshot;
  onRequestPermissions: () => Promise<PermissionSnapshot>;
  onOpenSettings: () => Promise<void>;
  onServerStarted: (ip: string, port: number, roomId: string) => void;
  onServerStopped: () => void;
  onBack: () => void;
}

function getConnectionTone(status: ConnectionStatus): BadgeTone {
  switch (status) {
    case 'connected':
      return 'success';
    case 'waiting':
      return 'info';
    case 'error':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const HostLobbyScreen: React.FC<HostLobbyScreenProps> = ({
  deviceName,
  serverStatus,
  nsdRegistered,
  serverMessage,
  connectionStatus,
  peerName,
  peerIp,
  network,
  permissions,
  onRequestPermissions,
  onOpenSettings,
  onServerStarted,
  onServerStopped,
  onBack,
}) => {
  const [localIp, setLocalIp] = useState(network.localIp || '0.0.0.0');
  const [portInput, setPortInput] = useState(String(DEFAULT_SIGNALING_PORT));
  const [roomId, setRoomId] = useState(() => generateRoomId());
  const [busy, setBusy] = useState(false);

  const isRunning = serverStatus === 'running';

  useEffect(() => {
    hostLobbyService
      .getLocalIp()
      .then(ip => setLocalIp(ip))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (network.localIp) {
      setLocalIp(network.localIp);
    }
  }, [network.localIp]);

  const handleToggleServer = async () => {
    if (busy) {
      return;
    }

    if (isRunning) {
      setBusy(true);
      try {
        await hostLobbyService.stopServer();
        onServerStopped();
      } catch (err) {
        Alert.alert('Stop Server Error', extractErrorMessage(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!permissions.allGranted) {
      const granted = await onRequestPermissions();
      if (!granted.allGranted) {
        Alert.alert(
          'Permissions Required',
          'Grant Camera and Microphone permissions before hosting calls.',
        );
        return;
      }
    }

    const validPort = parseValidPort(portInput);
    if (!validPort) {
      Alert.alert('Invalid Port', 'Enter a TCP port between 1024 and 65535.');
      return;
    }

    setBusy(true);
    try {
      const info = await hostLobbyService.startServer(
        validPort,
        roomId,
        deviceName,
      );
      setLocalIp(info.ip);
      onServerStarted(info.ip, info.port, info.roomId);
    } catch (err) {
      Alert.alert('Failed to Start Server', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleBack = async () => {
    if (isRunning) {
      await hostLobbyService.stopServer().catch(() => {});
      onServerStopped();
    }
    onBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <HeaderBar
        title="Host Signaling Server"
        subtitle={`Device: ${deviceName}`}
        rightBadge="HOST"
        onBack={handleBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <PermissionBanner
          permissions={permissions}
          onRequest={onRequestPermissions}
          onOpenSettings={onOpenSettings}
        />

        <ConnectionDiagnosticsBar
          network={network}
          connectionStatus={connectionStatus}
          reason={serverMessage}
        />

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Local Server Details</Text>
            <StatusBadge
              label={isRunning ? 'Server Running' : 'Stopped'}
              tone={isRunning ? 'success' : 'neutral'}
            />
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Host IP Address</Text>
            <Text style={styles.detailValue}>{localIp}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>NSD Auto-Discovery</Text>
            <Text style={styles.detailValue}>
              {isRunning
                ? nsdRegistered
                  ? 'Broadcasting (_p2pcall._tcp)'
                  : 'Registering / Fallback IP'
                : 'Inactive'}
            </Text>
          </View>

          <View style={styles.roomCodeBox}>
            <View>
              <Text style={styles.roomLabel}>Room ID</Text>
              <Text style={styles.roomValue}>{roomId}</Text>
            </View>
            <TouchableOpacity
              style={[
                styles.secondaryButton,
                isRunning && styles.secondaryButtonDisabled,
              ]}
              disabled={isRunning}
              onPress={() => setRoomId(generateRoomId())}
            >
              <Text style={styles.secondaryButtonText}>New ID</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>WebSocket Port</Text>
          <TextInput
            style={styles.input}
            value={portInput}
            onChangeText={setPortInput}
            keyboardType="number-pad"
            editable={!isRunning}
            placeholder="8888"
            placeholderTextColor="#64748B"
            maxLength={5}
          />

          <TouchableOpacity
            style={[
              isRunning ? styles.dangerButton : styles.primaryButton,
              busy && styles.buttonDisabled,
            ]}
            disabled={busy}
            onPress={handleToggleServer}
            activeOpacity={0.82}
          >
            <Text style={styles.buttonText}>
              {busy
                ? 'Please wait...'
                : isRunning
                  ? 'Stop Local Server'
                  : 'Start Local Server'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.helperText}>
            Share the Host IP, Port, and Room ID with the Client device if mDNS
            auto-discovery is restricted on your mobile hotspot or router.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Connected Client</Text>
            <StatusBadge
              label={
                connectionStatus === 'connected'
                  ? 'Client Connected'
                  : isRunning
                    ? 'Waiting for Client'
                    : 'Offline'
              }
              tone={getConnectionTone(connectionStatus)}
            />
          </View>

          {connectionStatus === 'connected' && peerName ? (
            <View style={styles.peerBox}>
              <Text style={styles.peerName}>{peerName}</Text>
              <Text style={styles.peerMeta}>
                IP: {peerIp} • Ready for incoming video call request
              </Text>
            </View>
          ) : (
            <Text style={styles.helperText}>
              {isRunning
                ? 'Listening for incoming WebSocket connections on the local network. When the Client starts a call, the Incoming Call screen will appear automatically.'
                : 'Start the local server to accept incoming Client connections.'}
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};
