import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { IncomingCallInfo, PermissionSnapshot } from '../../types/p2p.types';
import { extractErrorMessage } from '../../utils/formatters';
import { incomingCallService } from './incomingCall.service';
import { styles } from './styles';

interface IncomingCallScreenProps {
  incomingCall: IncomingCallInfo;
  permissions: PermissionSnapshot;
  onRequestPermissions: () => Promise<PermissionSnapshot>;
  onAccepted: () => void;
  onRejected: () => void;
}

export const IncomingCallScreen: React.FC<IncomingCallScreenProps> = ({
  incomingCall,
  permissions,
  onRequestPermissions,
  onAccepted,
  onRejected,
}) => {
  const [busy, setBusy] = useState(false);

  const initials = incomingCall.callerName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleAccept = async () => {
    if (busy) {
      return;
    }
    if (!permissions.allGranted) {
      const result = await onRequestPermissions();
      if (!result.allGranted) {
        Alert.alert(
          'Permissions Required',
          'Camera and Microphone permissions are required to answer this video call.',
        );
        return;
      }
    }
    setBusy(true);
    try {
      await incomingCallService.acceptIncomingCall();
      onAccepted();
    } catch (err) {
      Alert.alert('Accept Call Failed', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await incomingCallService.rejectIncomingCall('Call declined by host');
      onRejected();
    } catch (err) {
      Alert.alert('Reject Call Error', extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topSection}>
        <View style={styles.incomingTag}>
          <Text style={styles.incomingTagText}>Incoming P2P Video Call</Text>
        </View>

        <View style={styles.avatarOuter}>
          <Text style={styles.avatarInitials}>{initials || 'CL'}</Text>
        </View>

        <Text style={styles.callerName}>{incomingCall.callerName}</Text>
        <Text style={styles.callerMeta}>
          Local IP: {incomingCall.callerIp || 'Local Network'}
        </Text>

        <View style={styles.roomPill}>
          <Text style={styles.roomText}>Room: {incomingCall.roomId}</Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <View style={styles.actionColumn}>
          <TouchableOpacity
            style={[styles.rejectButton, busy && styles.buttonDisabled]}
            disabled={busy}
            onPress={handleReject}
            activeOpacity={0.8}
          >
            <Text style={styles.actionIconText}>NO</Text>
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Decline</Text>
        </View>

        <View style={styles.actionColumn}>
          <TouchableOpacity
            style={[styles.acceptButton, busy && styles.buttonDisabled]}
            disabled={busy}
            onPress={handleAccept}
            activeOpacity={0.8}
          >
            <Text style={styles.actionIconText}>YES</Text>
          </TouchableOpacity>
          <Text style={styles.actionLabel}>Accept</Text>
        </View>
      </View>
    </SafeAreaView>
  );
};
