import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PermissionBanner } from '../../components/PermissionBanner';
import { StatusBadge } from '../../components/StatusBadge';
import type { NetworkSnapshot, PermissionSnapshot } from '../../types/p2p.types';
import { extractErrorMessage } from '../../utils/formatters';
import { modeSelectionService } from './modeSelection.service';
import { styles } from './styles';

interface ModeSelectionScreenProps {
  deviceName: string;
  onChangeDeviceName: (name: string) => void;
  network: NetworkSnapshot;
  permissions: PermissionSnapshot;
  onRequestPermissions: () => Promise<PermissionSnapshot>;
  onOpenSettings: () => Promise<void>;
  onSelectHost: () => void;
  onSelectClient: () => void;
}

export const ModeSelectionScreen: React.FC<ModeSelectionScreenProps> = ({
  deviceName,
  onChangeDeviceName,
  network,
  permissions,
  onRequestPermissions,
  onOpenSettings,
  onSelectHost,
  onSelectClient,
}) => {
  const [localIp, setLocalIp] = useState(network.localIp || '0.0.0.0');

  const loadInfo = useCallback(async () => {
    try {
      const info = await modeSelectionService.fetchEnvironmentInfo();
      setLocalIp(info.localIp);
      if (!deviceName.trim() && info.deviceName) {
        onChangeDeviceName(info.deviceName);
      }
    } catch (err) {
      Alert.alert('Device Info Error', extractErrorMessage(err));
    }
  }, [deviceName, onChangeDeviceName]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  useEffect(() => {
    if (network.localIp) {
      setLocalIp(network.localIp);
    }
  }, [network.localIp]);

  const ensureReadyAndNavigate = async (next: () => void) => {
    if (!permissions.allGranted) {
      const result = await onRequestPermissions();
      if (!result.allGranted) {
        Alert.alert(
          'Permissions Needed',
          'Camera and Microphone permissions are required before hosting or joining a video call.',
        );
        return;
      }
    }
    if (!localIp || localIp === '0.0.0.0') {
      Alert.alert(
        'Local Network Required',
        'Connect both Android devices to the same Wi-Fi network or mobile hotspot.',
      );
      return;
    }
    next();
  };

  const hasIp = Boolean(localIp && localIp !== '0.0.0.0');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroSection}>
          <Text style={styles.eyebrow}>Local WebRTC + Kotlin Native</Text>
          <Text style={styles.title}>Peer-to-Peer Video Call</Text>
          <Text style={styles.subtitle}>
            Direct device-to-device audio and video over local Wi-Fi or mobile
            hotspot with zero cloud servers.
          </Text>
        </View>

        <PermissionBanner
          permissions={permissions}
          onRequest={onRequestPermissions}
          onOpenSettings={onOpenSettings}
        />

        <View style={styles.infoCard}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.fieldLabel}>Local Network IP</Text>
              <Text style={styles.ipValue}>
                {hasIp ? localIp : 'Not Connected'}
              </Text>
            </View>
            <StatusBadge
              label={hasIp ? 'Wi-Fi / Hotspot Ready' : 'Offline'}
              tone={hasIp ? 'success' : 'danger'}
            />
          </View>

          <View style={styles.rowBetween}>
            <Text style={styles.fieldLabel}>Device Name</Text>
            <TouchableOpacity onPress={loadInfo}>
              <Text style={styles.refreshLink}>Refresh IP</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            value={deviceName}
            onChangeText={onChangeDeviceName}
            placeholder="Enter device display name"
            placeholderTextColor="#64748B"
            maxLength={32}
          />
        </View>

        <Text style={styles.sectionHeading}>Choose Device Role</Text>

        <TouchableOpacity
          style={styles.modeCard}
          activeOpacity={0.82}
          onPress={() => ensureReadyAndNavigate(onSelectHost)}
        >
          <View style={styles.modeCardHeader}>
            <Text style={styles.modeTitle}>Host Mode (Server)</Text>
            <View style={styles.hostTag}>
              <Text style={styles.hostTagText}>DEVICE A</Text>
            </View>
          </View>
          <Text style={styles.modeDescription}>
            Starts a local WebSocket signaling server, generates a unique Room
            ID, advertises via Android NSD, and accepts or declines incoming
            video calls.
          </Text>
          <Text style={styles.modeFooter}>Start as Host {'->'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.modeCard}
          activeOpacity={0.82}
          onPress={() => ensureReadyAndNavigate(onSelectClient)}
        >
          <View style={styles.modeCardHeader}>
            <Text style={styles.modeTitle}>Client Mode (Caller)</Text>
            <View style={styles.clientTag}>
              <Text style={styles.clientTagText}>DEVICE B</Text>
            </View>
          </View>
          <Text style={styles.modeDescription}>
            Discovers nearby Host devices via Android NSD or connects directly
            by IP address & Room ID to initiate a two-way WebRTC video call.
          </Text>
          <Text style={styles.modeFooter}>Join as Client {'->'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};
