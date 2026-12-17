import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { PeerCard } from '../../components/PeerCard';
import { PermissionBanner } from '../../components/PermissionBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import type {
  CallStatus,
  ConnectionStatus,
  DiscoveredPeer,
  NetworkSnapshot,
  PermissionSnapshot,
} from '../../types/p2p.types';
import { DEFAULT_SIGNALING_PORT } from '../../utils/constants';
import { extractErrorMessage } from '../../utils/formatters';
import { isValidRoomId } from '../../utils/roomId';
import { isValidIpv4, parseValidPort } from '../../utils/validators';
import { clientDiscoveryService } from './clientDiscovery.service';
import { styles } from './styles';

interface ClientDiscoveryScreenProps {
  deviceName: string;
  discoveredPeers: DiscoveredPeer[];
  connectionStatus: ConnectionStatus;
  connectionReason: string;
  callStatus: CallStatus;
  callReason: string;
  connectedPeerName: string;
  connectedPeerIp: string;
  connectedRoomId: string;
  network: NetworkSnapshot;
  permissions: PermissionSnapshot;
  onRequestPermissions: () => Promise<PermissionSnapshot>;
  onOpenSettings: () => Promise<void>;
  onClearDiscoveredPeers: () => void;
  onBack: () => void;
}

function getBadgeTone(status: ConnectionStatus): BadgeTone {
  switch (status) {
    case 'connected':
      return 'success';
    case 'connecting':
    case 'reconnecting':
      return 'warning';
    case 'error':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const ClientDiscoveryScreen: React.FC<ClientDiscoveryScreenProps> = ({
  deviceName,
  discoveredPeers,
  connectionStatus,
  connectionReason,
  callStatus,
  callReason,
  connectedPeerName,
  connectedPeerIp,
  connectedRoomId,
  network,
  permissions,
  onRequestPermissions,
  onOpenSettings,
  onClearDiscoveredPeers,
  onBack,
}) => {
  const [hostIp, setHostIp] = useState('');
  const [portInput, setPortInput] = useState(String(DEFAULT_SIGNALING_PORT));
  const [roomId, setRoomId] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [busy, setBusy] = useState(false);

  const isConnected = connectionStatus === 'connected';
  const isCalling = callStatus === 'calling';

  const startScan = useCallback(async () => {
    onClearDiscoveredPeers();
    setIsScanning(true);
    try {
      await clientDiscoveryService.startDiscovery();
    } catch (err) {
      setIsScanning(false);
      Alert.alert('Discovery Error', extractErrorMessage(err));
    }
  }, [onClearDiscoveredPeers]);

  useEffect(() => {
    if (!isConnected) {
      startScan();
    } else {
      clientDiscoveryService.stopDiscovery().catch(() => {});
      setIsScanning(false);
    }
    return () => {
      clientDiscoveryService.stopDiscovery().catch(() => {});
    };
  }, [isConnected, startScan]);

  const connectWithDetails = async (
    targetIp: string,
    targetPort: number,
    targetRoom: string,
  ) => {
    if (busy) {
      return;
    }
    if (!permissions.allGranted) {
      const granted = await onRequestPermissions();
      if (!granted.allGranted) {
        Alert.alert(
          'Permissions Required',
          'Grant Camera and Microphone permissions before connecting.',
        );
        return;
      }
    }

    setHostIp(targetIp);
    setPortInput(String(targetPort));
    setRoomId(targetRoom);
    setBusy(true);
    try {
      await clientDiscoveryService.connectToHost(
        targetIp,
        targetPort,
        targetRoom,
        deviceName,
      );
    } catch (err) {
      Alert.alert('Connection Failed', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleManualConnect = async () => {
    if (!isValidIpv4(hostIp)) {
      Alert.alert(
        'Invalid IP Address',
        'Enter a valid local IPv4 address (for example 192.168.1.25).',
      );
      return;
    }
    const validPort = parseValidPort(portInput);
    if (!validPort) {
      Alert.alert('Invalid Port', 'Enter a port between 1024 and 65535.');
      return;
    }
    if (!isValidRoomId(roomId)) {
      Alert.alert('Invalid Room ID', 'Enter the Room ID displayed on Host.');
      return;
    }
    await connectWithDetails(hostIp.trim(), validPort, roomId.trim());
  };

  const handleStartCall = async () => {
    if (!permissions.allGranted) {
      const granted = await onRequestPermissions();
      if (!granted.allGranted) {
        return;
      }
    }
    try {
      await clientDiscoveryService.initiateVideoCall();
    } catch (err) {
      Alert.alert('Unable to Start Call', extractErrorMessage(err));
    }
  };

  const handleReconnect = async () => {
    setBusy(true);
    try {
      await clientDiscoveryService.reconnect();
    } catch (err) {
      Alert.alert('Reconnect Failed', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await clientDiscoveryService.disconnect();
    } catch (err) {
      Alert.alert('Disconnect Error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleBack = async () => {
    await clientDiscoveryService.stopDiscovery().catch(() => {});
    if (isConnected || connectionStatus === 'connecting') {
      await clientDiscoveryService.disconnect().catch(() => {});
    }
    onBack();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <HeaderBar
        title="Client Connection"
        subtitle={`Device: ${deviceName}`}
        rightBadge="CLIENT"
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
          reason={connectionReason}
          showReconnect={Boolean(connectedPeerIp || hostIp)}
          onReconnect={handleReconnect}
        />

        {isConnected ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Connected Host</Text>
              <StatusBadge label="Connected" tone="success" />
            </View>

            <View style={styles.connectedBox}>
              <Text style={styles.peerTitle}>
                {connectedPeerName || 'Host Device'}
              </Text>
              <Text style={styles.peerMeta}>
                {connectedPeerIp}:{portInput} • Room {connectedRoomId || roomId}
              </Text>
            </View>

            {isCalling ? (
              <View style={styles.callingBanner}>
                <ActivityIndicator color="#3B82F6" />
                <Text style={styles.callingText}>
                  Ringing {connectedPeerName || 'Host'}... Waiting for answer
                </Text>
              </View>
            ) : null}

            {callStatus === 'rejected' && callReason ? (
              <Text style={styles.emptyText}>{callReason}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.successButton, isCalling && styles.buttonDisabled]}
              disabled={isCalling}
              onPress={handleStartCall}
              activeOpacity={0.82}
            >
              <Text style={styles.buttonText}>
                {isCalling ? 'Calling Host...' : 'Start Video Call'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dangerButton}
              disabled={busy}
              onPress={handleDisconnect}
              activeOpacity={0.82}
            >
              <Text style={styles.buttonText}>Disconnect from Host</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Discovered Hosts (NSD)</Text>
                <TouchableOpacity onPress={startScan}>
                  <Text style={styles.scanLink}>
                    {isScanning ? 'Rescan' : 'Scan'}
                  </Text>
                </TouchableOpacity>
              </View>

              {discoveredPeers.length === 0 ? (
                <Text style={styles.emptyText}>
                  {isScanning
                    ? 'Searching local network for Host devices (_p2pcall._tcp)...'
                    : 'No hosts discovered yet. Tap Scan or enter Host IP manually below.'}
                </Text>
              ) : (
                discoveredPeers.map(peer => (
                  <PeerCard
                    key={peer.serviceName}
                    peer={peer}
                    disabled={busy || connectionStatus === 'connecting'}
                    onConnect={selected =>
                      connectWithDetails(
                        selected.ip,
                        selected.port,
                        selected.roomId,
                      )
                    }
                  />
                ))
              )}
            </View>

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Manual Host Connection</Text>
                <StatusBadge
                  label={connectionStatus.toUpperCase()}
                  tone={getBadgeTone(connectionStatus)}
                />
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.ipInputWrap}>
                  <Text style={styles.inputLabel}>Host IP Address</Text>
                  <TextInput
                    style={styles.input}
                    value={hostIp}
                    onChangeText={setHostIp}
                    placeholder="192.168.1.10"
                    placeholderTextColor="#64748B"
                    keyboardType="numeric"
                    autoCapitalize="none"
                  />
                </View>
                <View style={styles.portInputWrap}>
                  <Text style={styles.inputLabel}>Port</Text>
                  <TextInput
                    style={styles.input}
                    value={portInput}
                    onChangeText={setPortInput}
                    placeholder="8888"
                    placeholderTextColor="#64748B"
                    keyboardType="number-pad"
                    maxLength={5}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Room ID</Text>
              <TextInput
                style={styles.input}
                value={roomId}
                onChangeText={setRoomId}
                placeholder="P2P-XXXXXX"
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
              />

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  (busy || connectionStatus === 'connecting') &&
                    styles.buttonDisabled,
                ]}
                disabled={busy || connectionStatus === 'connecting'}
                onPress={handleManualConnect}
                activeOpacity={0.82}
              >
                <Text style={styles.buttonText}>
                  {busy || connectionStatus === 'connecting'
                    ? 'Connecting...'
                    : 'Connect to Host'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};
