import React, { useEffect, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CallControlBar } from '../../components/CallControlBar';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { PeerVideoView } from '../../native/PeerVideoView';
import type {
  CallStatus,
  MediaControlState,
  RemoteMediaState,
} from '../../types/p2p.types';
import {
  extractErrorMessage,
  formatCallDuration,
} from '../../utils/formatters';
import { videoCallService } from './videoCall.service';
import { styles } from './styles';

interface VideoCallScreenProps {
  peerName: string;
  callStatus: CallStatus;
  iceState: string;
  remoteMedia: RemoteMediaState;
  onCallEndedLocally: () => void;
}

function getCallTone(status: CallStatus): BadgeTone {
  switch (status) {
    case 'active':
      return 'success';
    case 'reconnecting':
    case 'connecting':
      return 'warning';
    default:
      return 'info';
  }
}

export const VideoCallScreen: React.FC<VideoCallScreenProps> = ({
  peerName,
  callStatus,
  iceState,
  remoteMedia,
  onCallEndedLocally,
}) => {
  const [media, setMedia] = useState<MediaControlState>({
    isMuted: false,
    isCameraEnabled: true,
    isFrontCamera: true,
    isSpeakerOn: true,
  });
  const [swapStreams, setSwapStreams] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    videoCallService
      .fetchDiagnostics()
      .then(diag => {
        setMedia({
          isMuted: diag.isMuted,
          isCameraEnabled: diag.isCameraEnabled,
          isFrontCamera: diag.isFrontCamera,
          isSpeakerOn: diag.isSpeakerOn,
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (callStatus !== 'active') {
      return;
    }
    const timer = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callStatus]);

  const handleToggleMute = async () => {
    try {
      const isMuted = await videoCallService.toggleMicrophone();
      setMedia(prev => ({ ...prev, isMuted }));
    } catch (err) {
      Alert.alert('Microphone Error', extractErrorMessage(err));
    }
  };

  const handleToggleCamera = async () => {
    try {
      const isCameraEnabled = await videoCallService.toggleCamera();
      setMedia(prev => ({ ...prev, isCameraEnabled }));
    } catch (err) {
      Alert.alert('Camera Error', extractErrorMessage(err));
    }
  };

  const handleSwitchCamera = async () => {
    try {
      const isFrontCamera = await videoCallService.switchCamera();
      setMedia(prev => ({ ...prev, isFrontCamera }));
    } catch (err) {
      Alert.alert('Switch Camera Error', extractErrorMessage(err));
    }
  };

  const handleToggleSpeaker = async () => {
    try {
      const isSpeakerOn = await videoCallService.toggleSpeakerphone();
      setMedia(prev => ({ ...prev, isSpeakerOn }));
    } catch (err) {
      Alert.alert('Audio Routing Error', extractErrorMessage(err));
    }
  };

  const handleEndCall = async () => {
    try {
      await videoCallService.endCall();
    } catch {
      // Ignore native end errors and return to lobby
    } finally {
      onCallEndedLocally();
    }
  };

  const mainStreamType = swapStreams ? 'local' : 'remote';
  const pipStreamType = swapStreams ? 'remote' : 'local';

  const initials = (peerName || 'Peer')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <View style={styles.container}>
      <PeerVideoView
        streamType={mainStreamType}
        mirror={mainStreamType === 'local' && media.isFrontCamera}
        scalingType="fill"
        zOrderMediaOverlay={false}
        style={styles.remoteVideo}
      />

      {mainStreamType === 'remote' && !remoteMedia.isCameraEnabled ? (
        <View style={styles.remotePlaceholder}>
          <View style={styles.placeholderAvatar}>
            <Text style={styles.placeholderInitials}>{initials || 'PR'}</Text>
          </View>
          <Text style={styles.placeholderText}>
            {peerName || 'Peer'} turned off their camera
          </Text>
        </View>
      ) : null}

      <SafeAreaView style={styles.overlaySafeArea}>
        <View>
          <View style={styles.topBar}>
            <View style={styles.peerInfo}>
              <Text style={styles.peerName} numberOfLines={1}>
                {peerName || 'Peer'}
              </Text>
              <Text style={styles.statusSubtext}>
                {callStatus === 'active'
                  ? `P2P Live • ${formatCallDuration(elapsedSeconds)}`
                  : `Negotiating ICE (${iceState})...`}
              </Text>
            </View>
            <StatusBadge
              label={
                callStatus === 'active' ? 'HD P2P' : callStatus.toUpperCase()
              }
              tone={getCallTone(callStatus)}
            />
          </View>

          {remoteMedia.isMuted || !remoteMedia.isCameraEnabled ? (
            <View style={styles.remoteFlagsRow}>
              {remoteMedia.isMuted ? (
                <View style={styles.remoteFlagPill}>
                  <Text style={styles.remoteFlagText}>Peer Muted</Text>
                </View>
              ) : null}
              {!remoteMedia.isCameraEnabled ? (
                <View style={styles.remoteFlagPill}>
                  <Text style={styles.remoteFlagText}>Peer Camera Off</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.middleSpacer} />

        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={styles.pipContainer}
            activeOpacity={0.9}
            onPress={() => setSwapStreams(prev => !prev)}
          >
            <PeerVideoView
              streamType={pipStreamType}
              mirror={pipStreamType === 'local' && media.isFrontCamera}
              scalingType="fill"
              zOrderMediaOverlay
              style={styles.pipVideo}
            />
            {pipStreamType === 'local' && !media.isCameraEnabled ? (
              <View style={styles.pipDisabledOverlay}>
                <Text style={styles.pipDisabledText}>Camera Off</Text>
              </View>
            ) : null}
          </TouchableOpacity>

          <CallControlBar
            media={media}
            onToggleMute={handleToggleMute}
            onToggleCamera={handleToggleCamera}
            onSwitchCamera={handleSwitchCamera}
            onToggleSpeaker={handleToggleSpeaker}
            onEndCall={handleEndCall}
          />
        </View>
      </SafeAreaView>
    </View>
  );
};
